// Component Lens: content script (isolated world).
// Classifies elements by the user's libraries (imported packs or typed rules),
// draws the hover card and outlines, and builds the page map.
// All UI lives in one shadow root so page styles can't touch it and it can't
// touch the page.
(() => {
  if (globalThis.__CL__) return;

  const RULES = globalThis.__CL_RULES__;

  // ---------- config ----------
  // LIB: id -> { label, color } for every enabled library that applies to this
  // site (see a library's "Only on" list), plus custom.
  let CONFIG, COMPILED, LIB, LIB_IDS;
  function applyConfig(raw) {
    let config, compiled;
    try {
      ({ config } = RULES.validateConfig(raw || RULES.DEFAULT_CONFIG));
      compiled = RULES.compile(config, { host: location.host });
    } catch (err) {
      // A broken saved config must never take the inspector down: start empty.
      console.warn('[Component Lens] saved libraries could not be used:', err);
      ({ config } = RULES.validateConfig(RULES.DEFAULT_CONFIG));
      compiled = RULES.compile(config);
    }
    CONFIG = config;
    COMPILED = compiled;
    LIB = {};
    for (const l of COMPILED.libs) LIB[l.id] = { label: l.name, color: l.color };
    LIB.custom = { label: 'Custom', color: config.custom.color };
    LIB_IDS = [...COMPILED.libs.map((l) => l.id), ...(config.custom.enabled ? ['custom'] : [])];
  }
  applyConfig(globalThis.__CL_CONFIG__);

  // ---------- bridge (MAIN world) ----------
  let lastAnswer = null;
  document.addEventListener('cl:answer', (e) => {
    try { lastAnswer = JSON.parse(e.detail); } catch { lastAnswer = null; }
  });
  function ask(eventName, el) {
    lastAnswer = null;
    if (el) el.setAttribute('data-cl-query', '');
    document.dispatchEvent(new CustomEvent(eventName)); // listeners run synchronously
    if (el) el.removeAttribute('data-cl-query');
    return lastAnswer || { devMode: false };
  }

  // ---------- classification ----------
  const isHost = (el) =>
    el.localName.includes('-') || el.getAttributeNames().some((a) => a.startsWith('_nghost-'));
  const TIER_WORD = { 3: 'class name', 2: 'selector', 1: 'prefix' };
  const hitLabel = (h) => (h.entry ? h.entry.className : h.name || h.rule);
  let timing = null; // per-library ms, collected during scan()

  // dev: { component, directives } from the bridge, or null.
  function classify(el, dev) {
    if (!(el instanceof Element) || el.closest('cl-lens-root')) return null;
    const ctx = RULES.contextFor(el, dev);

    const perLib = [];
    for (const lib of COMPILED.libs) {
      const t0 = timing ? performance.now() : 0;
      const hits = RULES.hitsFor(lib, ctx);
      const excludedBy = hits.length ? RULES.excluded(lib, ctx) : null;
      if (timing) timing[lib.id] = (timing[lib.id] || 0) + performance.now() - t0;
      if (!hits.length) continue;
      hits.sort(RULES.byStrength);
      perLib.push({ lib, hits, best: hits[0], excludedBy });
    }

    const live = perLib.filter((p) => !p.excludedBy)
      .sort((a, b) => RULES.byStrength(a.best, b.best) || a.lib.order - b.lib.order);

    if (live.length) {
      const win = live[0];
      const best = win.best;
      const top = best.tier;
      // Two or more libraries claimed it as a component at the winning tier,
      // counting the ones an Exclude line then removed.
      const claimants = perLib.filter((p) => p.hits.some((h) => h.tier === top && h.kind === 'component'));
      const ambiguous = best.kind === 'component' && claimants.length > 1;
      const tiedLive = live.filter((p) => RULES.rank(p.best) === RULES.rank(best));
      // An exclude only decided it if that library would otherwise have won.
      const beatenByExclude = perLib.find((p) => p.excludedBy && (RULES.rank(p.best) > RULES.rank(best)
        || (RULES.rank(p.best) === RULES.rank(best) && p.lib.order < win.lib.order)));
      const resolvedBy = beatenByExclude
        ? `excluded ${beatenByExclude.lib.name} (${beatenByExclude.excludedBy})`
        : tiedLive.length > 1 ? 'list order' : TIER_WORD[top];

      const others = perLib.filter((p) => p !== win);
      const directives = [
        ...win.hits.filter((h) => h !== best && h.entry && h.entry !== best.entry).map((h) => `${win.lib.name}: ${hitLabel(h)}`),
        ...others.filter((p) => !p.excludedBy && p.best.kind === 'directive').map((p) => `${p.lib.name}: ${hitLabel(p.best)}`),
      ].filter((v, i, a) => a.indexOf(v) === i);

      return {
        library: win.lib.id,
        // Component-list class, then a class: hit's own name, then the dev-mode component
        // (only for component wins), then a class-token name, then the rule or tag.
        name: best.entry?.className
          || (best.tier === RULES.TIER.class && best.name)
          || (best.kind === 'component' && dev?.component)
          || best.name
          || (best.kind === 'directive' ? best.rule : `<${el.localName}>`),
        selector: best.entry?.selector || best.rule,
        file: best.entry?.file || null,
        kind: best.kind,
        matchedBy: best.entry ? `${best.rule} → ${best.entry.selector}` : best.rule,
        // Live directive hits are already listed under Directives on the card.
        alsoMatched: others
          .filter((p) => p.excludedBy || p.best.kind === 'component')
          .map((p) => ({ lib: p.lib.name, rule: p.best.rule, excluded: Boolean(p.excludedBy) })),
        directives,
        ambiguous,
        resolvedBy,
      };
    }

    if (CONFIG.custom.enabled && ((dev && dev.component) || isHost(el))) {
      return {
        library: 'custom',
        name: dev?.component || `<${el.localName}>`,
        selector: el.localName,
        file: null,
        kind: 'component',
        matchedBy: dev?.component ? (dev.framework === 'react' ? 'React component name' : 'Angular dev-mode component') : el.localName.includes('-') ? 'custom element tag' : 'Angular host attribute',
        alsoMatched: perLib.map((p) => ({ lib: p.lib.name, rule: p.best.rule, excluded: true })),
        directives: (dev?.directives || []).filter((d) => d !== dev?.component),
        ambiguous: false,
        resolvedBy: dev?.component ? 'class name' : el.localName.includes('-') ? 'custom element tag' : 'Angular host attribute',
      };
    }
    return null;
  }

  // Asks the bridge about each node on the way up, so class: rules and dev-mode
  // names work on hover exactly as they do in the page-map scan.
  function nearestComponent(el) {
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      if (node.closest('cl-lens-root')) return null;
      const query = ask('cl:query', node);
      const info = classify(node, query.devMode ? query : null);
      if (info) return { el: node, info, query };
    }
    return null;
  }

  function ancestry(el) {
    const chain = [];
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const info = classify(node, null);
      if (info) chain.unshift(info);
    }
    return chain;
  }

  // ---------- UI root ----------
  const host = document.createElement('cl-lens-root');
  host.style.cssText = 'all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { all: initial; }
    #layer, #outlines, .panel {
      --cl-bg: #0F172A; --cl-surface: #1B2336; --cl-surface-2: #272F42;
      --cl-border: #334155; --cl-border-strong: #475569;
      --cl-fg: #F8FAFC; --cl-fg-muted: #94A3B8;
      --cl-accent: #22C55E; --cl-on-accent: #0F172A;
      --cl-warn: #FBBF24; --cl-danger: #F87171; --cl-ring: #F8FAFC;
      --cl-mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      --cl-sans: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
      --cl-shadow: 0 12px 32px rgba(0,0,0,.45);
      font-family: var(--cl-sans); font-size: 13px; line-height: 1.45; font-weight: 400;
      color: var(--cl-fg); text-align: left; letter-spacing: normal; text-transform: none;
      -webkit-font-smoothing: antialiased;
    }
    *, *::before, *::after { box-sizing: border-box; }
    #layer { position: relative; z-index: 2; } /* hover box + card above outline labels */
    .panel { z-index: 3; }
    svg.i { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
    .mono, code { font-family: var(--cl-mono); font-size: 12px; overflow-wrap: anywhere; }
    .muted { color: var(--cl-fg-muted); }
    .warn { color: var(--cl-warn); }
    .num { font-family: var(--cl-mono); font-variant-numeric: tabular-nums; }
    .dot { display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--lib, var(--cl-fg-muted)); }

    /* hover box + outlines */
    .box { position: fixed; pointer-events: none; border: 2px solid; border-radius: 4px; transition: border-color 150ms, background-color 150ms; }
    .outline { position: fixed; pointer-events: none; border: 1px dashed; border-radius: 2px; }
    .outline span { position: absolute; top: -18px; left: -1px; font: 600 12px/18px var(--cl-mono); padding: 0 5px; border-radius: 4px 4px 0 0; white-space: nowrap; }

    /* hover / pinned card */
    .card { position: fixed; max-width: 380px; min-width: 260px; background: var(--cl-bg); color: var(--cl-fg);
      border: 1px solid var(--cl-border); border-left: 3px solid var(--lib, var(--cl-border-strong)); border-radius: 10px;
      padding: 12px; box-shadow: var(--cl-shadow); pointer-events: none; }
    .card.pinned { pointer-events: auto; outline: 2px solid var(--cl-warn); outline-offset: 2px; }
    .card-head { display: flex; align-items: center; gap: 8px; }
    .pill { display: inline-flex; align-items: center; gap: 6px; padding: 1px 8px; border: 1px solid var(--lib); border-radius: 999px; font-size: 12px; font-weight: 600; color: var(--cl-fg); white-space: nowrap; }
    .kind { font-size: 12px; color: var(--cl-fg-muted); }
    .name { display: block; margin: 8px 0 4px; font: 600 14px/1.35 var(--cl-mono); overflow-wrap: anywhere; }
    .kv { display: grid; grid-template-columns: 88px 1fr; gap: 4px 12px; margin: 8px 0 0; }
    .kv dt { color: var(--cl-fg-muted); font-size: 12px; }
    .kv dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
    .kv dd.warn, .kv dt.warn { color: var(--cl-warn); }
    .chain { display: inline-flex; align-items: center; gap: 4px; }
    .kv .sep { color: var(--cl-fg-muted); padding: 0 6px; }
    .inputs { margin-top: 12px; border-top: 1px solid var(--cl-border); padding-top: 8px; max-height: 180px; overflow: auto; display: grid; grid-template-columns: minmax(90px, max-content) 1fr; gap: 2px 12px; }
    .inputs b { font: 500 12px var(--cl-mono); color: #93C5FD; }
    .card .hint { margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--cl-border); font-size: 12px; color: var(--cl-fg-muted); }
    .card.pinned .hint { color: var(--cl-warn); }
    .card .prod { margin-top: 8px; font-size: 12px; color: var(--cl-fg-muted); }

    /* page map panel */
    .panel { position: fixed; top: 0; right: 0; bottom: 0; width: 420px; max-width: 100vw; background: var(--cl-bg);
      border-left: 1px solid var(--cl-border); pointer-events: auto; box-shadow: var(--cl-shadow);
      display: flex; flex-direction: column; }
    .panel header { padding: 12px 16px; border-bottom: 1px solid var(--cl-border); display: flex; flex-direction: column; gap: 8px; }
    .panel .titlebar { display: flex; align-items: center; gap: 8px; }
    .panel h2 { margin: 0; flex: 1; display: flex; align-items: center; gap: 8px; font: 600 14px/1.3 var(--cl-mono); color: var(--cl-fg); }
    .panel .toolbar { display: flex; gap: 8px; flex-wrap: wrap; }
    button { font: 500 12px/1.2 var(--cl-sans); display: inline-flex; align-items: center; gap: 6px; min-height: 28px; margin: 0;
      border: 1px solid var(--cl-border-strong); background: var(--cl-surface); color: var(--cl-fg); border-radius: 6px;
      padding: 4px 10px; cursor: pointer; transition: background-color 150ms, border-color 150ms, color 150ms; }
    button:hover { background: var(--cl-surface-2); }
    button.on { background: var(--cl-accent); color: var(--cl-on-accent); border-color: var(--cl-accent); }
    button.icon { width: 28px; padding: 0; justify-content: center; border-color: transparent; background: transparent; color: var(--cl-fg-muted); }
    button.icon:hover { background: var(--cl-surface-2); color: var(--cl-fg); }
    :focus { outline: none; }
    :focus-visible { outline: 2px solid var(--cl-ring); outline-offset: 2px; }
    .note { display: flex; gap: 8px; background: var(--cl-surface); border: 1px solid var(--cl-border); border-left: 3px solid var(--cl-warn);
      border-radius: 6px; padding: 8px 12px; margin: 12px 16px 0; font-size: 12px; color: var(--cl-fg); }
    .note .warn { flex: none; }
    .stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; padding: 12px 16px 0; }
    .stat { background: var(--cl-surface); border: 1px solid var(--cl-border); border-top: 3px solid var(--lib); border-radius: 10px; padding: 8px 12px; min-width: 0; }
    .stat .lbl { display: block; font-size: 12px; color: var(--cl-fg-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stat strong { display: block; font: 600 20px/1.2 var(--cl-mono); font-variant-numeric: tabular-nums; margin: 2px 0; }
    .stat .sub { font-size: 12px; color: var(--cl-fg-muted); font-variant-numeric: tabular-nums; }
    .share { padding: 12px 16px 0; }
    .bar { display: flex; height: 6px; border-radius: 3px; overflow: hidden; background: var(--cl-surface-2); }
    .share p { margin: 8px 0 0; font-size: 12px; color: var(--cl-fg-muted); }
    .share p b { color: var(--cl-fg); font-family: var(--cl-mono); font-variant-numeric: tabular-nums; font-weight: 600; }
    .filters { display: flex; gap: 6px; padding: 12px 16px 0; flex-wrap: wrap; }
    .filters button { border-radius: 999px; padding: 4px 10px 4px 8px; background: transparent; color: var(--cl-fg-muted); }
    .filters button .dot { background: transparent; border: 1.5px solid var(--lib); }
    .filters button.on { background: var(--cl-surface-2); color: var(--cl-fg); border-color: var(--cl-border-strong); }
    .filters button.on .dot { background: var(--lib); }
    .tabs { display: flex; gap: 4px; padding: 12px 16px 0; border-bottom: 1px solid var(--cl-border); }
    .tabs button { border: 0; border-radius: 6px 6px 0 0; background: transparent; color: var(--cl-fg-muted); padding: 6px 12px; box-shadow: inset 0 -2px 0 transparent; }
    .tabs button:hover { color: var(--cl-fg); background: var(--cl-surface); }
    .tabs button[aria-selected="true"] { color: var(--cl-fg); box-shadow: inset 0 -2px 0 var(--cl-accent); background: transparent; }
    .body { flex: 1; overflow: auto; padding: 8px 16px 16px; }
    .body p { margin: 8px 0; font-size: 12px; color: var(--cl-fg-muted); }
    .inv { list-style: none; margin: 0; padding: 0; }
    .inv-head, .inv-row { display: grid; grid-template-columns: minmax(0, 1fr) 112px 40px; gap: 12px; align-items: start; }
    .inv-head { position: sticky; top: -8px; z-index: 1; background: var(--cl-bg); padding: 8px 8px 6px; border-bottom: 1px solid var(--cl-border); font-size: 12px; font-weight: 600; color: var(--cl-fg-muted); }
    .inv-head span:last-child, .inv-row .count { text-align: right; }
    .inv-row { padding: 8px; border-radius: 6px; border-bottom: 1px solid var(--cl-surface); cursor: pointer; transition: background-color 150ms; }
    .inv-row:hover { background: var(--cl-surface); }
    .inv-row .cname { display: flex; align-items: center; gap: 8px; font: 600 13px var(--cl-mono); overflow-wrap: anywhere; min-width: 0; }
    .inv-row .sub { margin: 2px 0 0 16px; color: var(--cl-fg-muted); }
    .inv-row .amb { margin: 4px 0 0 16px; font-size: 12px; color: var(--cl-warn); }
    .inv-row .lib { font-size: 12px; color: var(--cl-fg-muted); overflow-wrap: anywhere; }
    .inv-row .count { font: 600 13px var(--cl-mono); font-variant-numeric: tabular-nums; }
    .tree { list-style: none; margin: 0; padding-left: 16px; border-left: 1px solid var(--cl-border); margin-left: 7px; }
    .tree.top { padding-left: 0; border-left: 0; margin-left: 0; }
    .tree li > span { display: inline-flex; align-items: center; gap: 8px; min-height: 28px; cursor: pointer; padding: 2px 8px; border-radius: 6px; transition: background-color 150ms; }
    .tree li > span:hover { background: var(--cl-surface); }
    .tree.comp li > span { font-family: var(--cl-mono); font-size: 12px; }
    .tree li.none { color: var(--cl-fg-muted); padding: 4px 8px; }
    .tree .hl { font: 600 12px var(--cl-mono); color: var(--cl-fg-muted); }
    dl.info { display: grid; grid-template-columns: 120px 1fr; gap: 0; margin: 0 0 8px; background: var(--cl-surface); border: 1px solid var(--cl-border); border-radius: 10px; overflow: hidden; }
    dl.info dt, dl.info dd { padding: 6px 12px; border-top: 1px solid var(--cl-border); }
    dl.info dt:first-of-type, dl.info dt:first-of-type + dd { border-top: 0; }
    dl.info dt { color: var(--cl-fg-muted); font-size: 12px; }
    dl.info dd { margin: 0; min-width: 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    dl.info code { background: var(--cl-surface-2); border-radius: 4px; padding: 0 4px; }
    h3 { display: flex; align-items: baseline; gap: 6px; margin: 16px 0 8px; font: 600 12px/1.3 var(--cl-sans); color: var(--cl-fg-muted); text-transform: uppercase; letter-spacing: .04em; }
    h3 .num { color: var(--cl-fg); }
    .flash { position: fixed; pointer-events: none; border: 3px solid var(--cl-warn, #FBBF24); border-radius: 4px; box-shadow: 0 0 0 9999px rgba(0,0,0,.25); transition: opacity 180ms; }
    @media (prefers-reduced-motion: reduce) {
      .box, .flash, button, .inv-row, .tree li > span { transition: none; }
    }
  </style><div id="layer"></div><div id="outlines"></div>`;
  const layer = root.getElementById('layer');
  const outlinesLayer = root.getElementById('outlines');
  // A page mid-way through replacing its document can briefly have no <html>.
  (document.documentElement || document).append(host);

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Library names come from user config: always escaped. Colours are validated hex.
  const libOf = (id) => LIB[id] || { label: id, color: '#6b7280' };
  const pill = (lib) => `<span class="pill" style="--lib:${libOf(lib).color}"><span class="dot"></span>${esc(libOf(lib).label)}</span>`;
  const dot = (lib) => `<span class="dot" style="--lib:${libOf(lib).color}" aria-hidden="true"></span>`;
  // Black or white text on a library colour, whichever contrasts more (WCAG luminance).
  const inkOn = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return '#fff';
    const n = parseInt(m[1], 16);
    const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return L > 0.179 ? '#000' : '#fff';
  };
  // Lucide-style 16px icons, drawn by hand (no external assets).
  const ICON_PATHS = {
    map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    outline: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/>',
    rescan: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
  };
  const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[k]}</svg>`;

  // ---------- hover ----------
  const state = { hover: false, outline: false, map: false };
  let box = null, card = null, pinned = null, raf = 0, lastTarget = null;

  function placeBox(el, color) {
    const r = el.getBoundingClientRect();
    box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-color:${color};background:${color}14;`;
  }

  function renderCard(el, info, query, x, y) {
    const chain = ancestry(el);
    card.style.setProperty('--lib', libOf(info.library).color);
    card.innerHTML = `
      <div class="card-head">${pill(info.library)}<span class="kind">${esc(info.kind)}</span></div>
      <span class="name">${esc(info.name)}</span>
      <dl class="kv">
        <dt>Selector</dt><dd class="mono">${esc(info.selector)}</dd>
        ${info.file ? `<dt>File</dt><dd class="mono muted">${esc(info.file)}</dd>` : ''}
        <dt>Matched by</dt><dd><span class="mono">${esc(info.matchedBy)}</span> <span class="muted">· won on ${esc(info.resolvedBy)}</span></dd>
        ${info.alsoMatched.length ? `<dt class="${info.ambiguous ? 'warn' : ''}">Also matched</dt><dd class="${info.ambiguous ? 'warn' : 'muted'}">${info.ambiguous ? '⚠ ' : ''}${info.alsoMatched.map((a) => `${esc(a.lib)} (<span class="mono">${esc(a.rule)}</span>${a.excluded ? ', excluded' : ''})`).join(', ')}</dd>` : ''}
        ${info.directives.length ? `<dt>${query.framework === 'react' ? 'Wraps' : 'Directives'}</dt><dd class="mono">${info.directives.map(esc).join(', ')}</dd>` : ''}
        ${chain.length ? `<dt>Inside</dt><dd>${chain.slice(-4).map((c) => `<span class="chain">${dot(c.library)}<span class="mono">${esc(c.name)}</span></span>`).join('<span class="sep" aria-hidden="true">›</span>')}</dd>` : ''}
      </dl>
      ${query.inputs?.length ? `<div class="inputs">${query.inputs.map((i) => `<b>${esc(i.name)}</b><span class="mono">${esc(i.value)}</span>`).join('')}</div>` : ''}
      ${!query.devMode ? `<div class="prod">Production build: no inputs; matched from selectors only.</div>` : ''}
      <div class="hint">${pinned ? 'Pinned · click again or Esc to release · $lens in console' : 'Click to pin'}</div>`;
    const w = 380, h = card.offsetHeight || 160;
    const left = Math.min(x + 14, innerWidth - w - 8);
    const top = y + 18 + h > innerHeight ? Math.max(8, y - h - 12) : y + 18;
    card.style.left = `${Math.max(8, left)}px`;
    card.style.top = `${top}px`;
  }

  function inspectAt(target, x, y) {
    const quick = nearestComponent(target);
    if (!quick) { box.style.display = 'none'; card.style.display = 'none'; return; }
    const { query, info } = quick;
    box.style.display = card.style.display = '';
    placeBox(quick.el, libOf(info.library).color);
    renderCard(quick.el, info, query, x, y);
    return quick.el;
  }

  function onMove(e) {
    if (pinned) return;
    const t = e.composedPath()[0];
    if (t === lastTarget) return;
    lastTarget = t;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => inspectAt(t, e.clientX, e.clientY));
  }

  function onClick(e) {
    if (e.composedPath().includes(host)) return;
    e.preventDefault();
    e.stopPropagation();
    if (pinned) { pinned = null; card.classList.remove('pinned'); lastTarget = null; return; }
    pinned = inspectAt(e.target, e.clientX, e.clientY) || null;
    if (pinned) { card.classList.add('pinned'); inspectAt(pinned, e.clientX, e.clientY); }
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (pinned) { pinned = null; card.classList.remove('pinned'); } else setFeature('hover', false);
    }
  }

  function setHover(on) {
    if (on) {
      box = document.createElement('div'); box.className = 'box';
      card = document.createElement('div'); card.className = 'card';
      layer.append(box, card);
      box.style.display = card.style.display = 'none';
      addEventListener('mousemove', onMove, true);
      addEventListener('click', onClick, true);
      addEventListener('keydown', onKey, true);
    } else {
      removeEventListener('mousemove', onMove, true);
      removeEventListener('click', onClick, true);
      removeEventListener('keydown', onKey, true);
      box?.remove(); card?.remove(); box = card = pinned = lastTarget = null;
    }
  }

  // ---------- page scan ----------
  function scan() {
    const t0 = performance.now();
    const answer = ask('cl:scan');
    const all = document.querySelectorAll('*'); // same order the bridge saw
    const dev = new Map((answer.items || []).map((it) => [it.i, { ...it, framework: answer.framework }]));
    const found = [];
    const perLib = (timing = {});
    try {
      all.forEach((el, i) => {
        const info = classify(el, dev.get(i) || null);
        if (info) found.push({ el, info });
      });
    } finally {
      timing = null;
    }
    const slowest = Object.entries(perLib).sort((a, b) => b[1] - a[1])[0];
    return {
      devMode: answer.devMode, framework: answer.framework || null, found, nodeCount: all.length, ms: Math.round(performance.now() - t0),
      slowest: slowest ? { id: slowest[0], ms: Math.round(slowest[1]) } : null,
    };
  }

  // ---------- outlines ----------
  let outlineTimer = 0;
  function drawOutlines() {
    outlinesLayer.innerHTML = '';
    if (!state.outline) return;
    const frag = document.createDocumentFragment();
    for (const { el, info } of scan().found) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      const d = document.createElement('div');
      const c = libOf(info.library).color;
      d.className = 'outline';
      d.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-color:${c};`;
      d.innerHTML = `<span style="background:${c};color:${inkOn(c)}">${esc(info.name)}</span>`;
      frag.append(d);
    }
    outlinesLayer.append(frag);
  }
  const redrawOutlines = () => { clearTimeout(outlineTimer); outlineTimer = setTimeout(drawOutlines, 120); };
  function setOutline(on) {
    if (on) { addEventListener('scroll', redrawOutlines, true); addEventListener('resize', redrawOutlines); drawOutlines(); }
    else { removeEventListener('scroll', redrawOutlines, true); removeEventListener('resize', redrawOutlines); outlinesLayer.innerHTML = ''; }
  }

  // ---------- page map ----------
  // hidden holds the library ids switched OFF, so libraries added later show by default.
  let panel = null, mapTab = 'components', hidden = new Set(), lastScan = null;

  function flash(el) {
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      const f = document.createElement('div');
      f.className = 'flash';
      f.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;`;
      layer.append(f);
      setTimeout(() => (f.style.opacity = '0'), 1400);
      setTimeout(() => f.remove(), 1600);
    }, 350);
    if (state.outline) redrawOutlines();
  }

  function pageInfo() {
    const ngVersion = document.querySelector('[ng-version]')?.getAttribute('ng-version') || null;
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter((h) => !h.closest('cl-lens-root'))
      .map((h) => ({ level: +h.tagName[1], text: h.textContent.trim().replace(/\s+/g, ' ').slice(0, 80), el: h }));
    const landmarks = [...document.querySelectorAll('header,nav,main,aside,footer,[role=banner],[role=navigation],[role=main],[role=complementary],[role=contentinfo],[role=search],form[aria-label],section[aria-label]')]
      .map((el) => ({ el, label: (el.getAttribute('role') || el.localName) + (el.getAttribute('aria-label') ? ` “${el.getAttribute('aria-label')}”` : '') }));
    // Custom properties per library, from each library's token: rules
    // (same-origin stylesheets only; cross-origin sheets can't be read).
    const tokenSets = Object.fromEntries(COMPILED.libs.map((l) => [l.id, new Set()]));
    const owners = COMPILED.libs.filter((l) => l.match.tokenPrefixes.length);
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules || []) {
        if (!rule.style) continue;
        for (const prop of rule.style) {
          if (!prop.startsWith('--')) continue;
          const lib = owners.find((l) => l.match.tokenPrefixes.some((t) => prop.startsWith(t)));
          if (lib) tokenSets[lib.id].add(prop);
        }
      }
    }
    const tokens = owners.map((l) => ({ id: l.id, name: l.name, color: l.color, prefixes: l.match.tokenPrefixes, count: tokenSets[l.id].size }));
    return {
      title: document.title, url: location.href, lang: document.documentElement.lang || '—',
      ngVersion, headings, landmarks,
      images: document.images.length,
      imagesNoAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      iframes: document.querySelectorAll('iframe').length,
      forms: document.forms.length,
      tokens,
    };
  }

  function groupByComponent(found) {
    const groups = new Map();
    for (const f of found) {
      const key = `${f.info.library}|${f.info.name}`;
      if (!groups.has(key)) groups.set(key, { ...f.info, els: [], ambiguousCount: 0 });
      const g = groups.get(key);
      g.els.push(f.el);
      if (f.info.ambiguous) g.ambiguousCount++;
    }
    return [...groups.values()].sort((a, b) => b.els.length - a.els.length || a.name.localeCompare(b.name));
  }

  function buildTree(found) {
    const set = new Map(found.map((f) => [f.el, { ...f, children: [] }]));
    const roots = [];
    for (const node of set.values()) {
      let p = node.el.parentElement;
      while (p && !set.has(p)) p = p.parentElement;
      (p ? set.get(p).children : roots).push(node);
    }
    return roots;
  }

  function exportJson(s, info, groups) {
    return JSON.stringify({
      page: { title: info.title, url: info.url, lang: info.lang, angular: info.ngVersion, framework: s.framework, devMode: s.devMode, scannedAt: new Date().toISOString(), domNodes: s.nodeCount },
      libraries: LIB_IDS.map((id, order) => ({ id, name: libOf(id).label, order })),
      summary: summarize(s.found),
      components: groups.map((g) => ({ library: g.library, name: g.name, selector: g.selector, matchedBy: g.matchedBy, file: g.file, instances: g.els.length, ambiguous: g.ambiguousCount })),
      headings: info.headings.map(({ level, text }) => ({ level, text })),
      landmarks: info.landmarks.map((l) => l.label),
      tokens: Object.fromEntries(info.tokens.map((t) => [t.id, t.count])),
      componentLists: Object.fromEntries(COMPILED.libs.filter((l) => l.componentCount).map((l) => [l.id, l.componentCount])),
    }, null, 2);
  }

  function summarize(found) {
    const out = Object.fromEntries(LIB_IDS.map((id) => [id, { types: new Set(), instances: 0 }]));
    for (const { info } of found) {
      const bucket = out[info.library] || (out[info.library] = { types: new Set(), instances: 0 });
      bucket.types.add(info.name);
      bucket.instances++;
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { types: v.types.size, instances: v.instances }]));
  }

  function renderMap() {
    if (!panel) return;
    const s = lastScan;
    const sum = summarize(s.found);
    const ids = Object.keys(sum);
    const total = ids.reduce((n, id) => n + sum[id].instances, 0) || 1;
    const fromLibs = ids.filter((id) => id !== 'custom').reduce((n, id) => n + sum[id].instances, 0);
    const visible = s.found.filter((f) => !hidden.has(f.info.library));
    const groups = groupByComponent(visible);
    const ambiguous = s.found.filter((f) => f.info.ambiguous).length;
    const info = pageInfo();

    let body = '';
    if (mapTab === 'components') {
      body = `${groups.length ? `<div class="inv-head" aria-hidden="true"><span>Component</span><span>Library</span><span>#</span></div>` : ''}
        <ul class="inv">${groups.map((g, gi) => `
        <li><div class="inv-row" role="button" tabindex="0" data-group="${gi}" aria-label="${esc(g.name)}, ${esc(libOf(g.library).label)}, ${g.els.length} on page. Jump to next instance">
          <div><span class="cname">${dot(g.library)}${esc(g.name)}</span>
          <div class="mono sub">${esc(g.selector)}</div>${g.file ? `<div class="mono sub">${esc(g.file)}</div>` : ''}
          ${g.ambiguousCount ? `<div class="amb">⚠ ${g.ambiguousCount} ambiguous (matched by more than one library)</div>` : ''}</div>
          <span class="lib">${esc(libOf(g.library).label)}</span><span class="count">${g.els.length}</span></div></li>`).join('')}</ul>
        ${groups.length ? '<p>Click a row, or press Enter on it, to jump through its instances.</p>' : '<p>No components match the filter.</p>'}`;
    } else if (mapTab === 'tree') {
      const nodes = [];
      const draw = (list, top) => `<ul class="tree comp${top ? ' top' : ''}">${list.map((n) => {
        nodes.push(n.el);
        return `<li><span role="button" tabindex="0" data-node="${nodes.length - 1}">${dot(n.info.library)}${esc(n.info.name)}</span>${n.children.length ? draw(n.children) : ''}</li>`;
      }).join('')}</ul>`;
      body = draw(buildTree(visible), true);
      panel._nodes = nodes;
    } else {
      body = `
        <h3>Page</h3><dl class="info">
          <dt>Title</dt><dd>${esc(info.title)}</dd><dt>URL</dt><dd class="mono">${esc(info.url)}</dd>
          <dt>Language</dt><dd>${esc(info.lang)}</dd>
          <dt>Framework</dt><dd>${s.framework === 'react' ? 'React · component names and props' : `Angular ${esc(info.ngVersion || 'not detected')} · ${s.devMode ? 'dev mode (class names + inputs)' : 'production (selector matching)'}`}</dd>
          <dt>DOM nodes</dt><dd><span class="num">${s.nodeCount}</span> · scanned in <span class="num">${s.ms}</span> ms</dd>
          <dt>Libraries</dt><dd>${COMPILED.libs.map((l) => esc(l.name)).join(' → ') || 'none enabled'}${CONFIG.custom.enabled ? ' → Custom' : ''} <span class="muted">(priority order)</span>${elsewhere() ? ` <span class="muted">· ${elsewhere()} limited to other sites</span>` : ''}</dd>
          <dt>Images</dt><dd><span class="num">${info.images}</span>${info.imagesNoAlt ? ` · <b class="warn">${info.imagesNoAlt} without alt</b>` : ''}</dd>
          <dt>Forms · iframes</dt><dd><span class="num">${info.forms}</span> · <span class="num">${info.iframes}</span></dd>
          <dt>Tokens on page</dt><dd>${info.tokens.map((t) => `<span class="num">${t.count}</span> ${esc(t.name)} (${t.prefixes.map((p) => `<code>${esc(p)}</code>`).join('/')})`).join(' · ') || 'no token: rules configured'}</dd>
          <dt>Component lists</dt><dd>${COMPILED.libs.filter((l) => l.componentCount).map((l) => `<span class="num">${l.componentCount}</span> ${esc(l.name)}`).join(' · ') || 'none (rules only)'}</dd>
        </dl>
        <h3>Landmarks <span class="num">${info.landmarks.length}</span></h3>
        <ul class="tree top">${info.landmarks.map((l, i) => `<li><span role="button" tabindex="0" data-landmark="${i}">${esc(l.label)}</span></li>`).join('') || '<li class="none">None</li>'}</ul>
        <h3>Headings <span class="num">${info.headings.length}</span></h3>
        <ul class="tree top">${info.headings.map((h, i) => `<li style="padding-left:${(h.level - 1) * 12}px"><span role="button" tabindex="0" data-heading="${i}"><span class="hl">H${h.level}</span> ${esc(h.text)}</span></li>`).join('') || '<li class="none">None</li>'}</ul>`;
      panel._info = info;
    }

    const focusSel = focusKey(root.activeElement);
    panel.innerHTML = `
      <header>
        <div class="titlebar"><h2 id="cl-map-title">${icon('map')}Page map</h2>
          <button data-act="close" class="icon" aria-label="Close page map" title="Close">${icon('close')}</button></div>
        <div class="toolbar">
          <button data-act="outline" class="${state.outline ? 'on' : ''}" aria-pressed="${state.outline}">${icon('outline')}<span class="lbl">Outlines</span></button>
          <button data-act="rescan">${icon('rescan')}<span class="lbl">Rescan</span></button>
          <button data-act="export">${icon('copy')}<span class="lbl">Copy JSON</span></button>
        </div></header>
      ${!s.devMode ? '<div class="note"><span class="warn" aria-hidden="true">⚠</span><span>Production build: matched by selectors only. Directives bound only as properties (e.g. [myTooltip]="x") are not visible. Run a dev build for class names and inputs.</span></div>' : ''}
      ${s.ms > 300 && s.slowest ? `<div class="note"><span class="warn" aria-hidden="true">⚠</span><span>Scan took ${s.ms} ms; ${esc(libOf(s.slowest.id).label)} rules took ${s.slowest.ms} ms. Fewer or narrower rules speed it up.</span></div>` : ''}
      <div class="stats">${ids.map((k) => `
        <div class="stat" style="--lib:${libOf(k).color}"><span class="lbl">${esc(libOf(k).label)}</span><strong>${sum[k].instances}</strong>
        <span class="sub">${sum[k].types} types</span></div>`).join('')}</div>
      <div class="share">
        <div class="bar" aria-hidden="true">${ids.map((k) => `<div title="${esc(libOf(k).label)}" style="width:${(sum[k].instances / total) * 100}%;background:${libOf(k).color}"></div>`).join('')}</div>
        <p>From a configured library: <b>${Math.round((fromLibs / total) * 100)}%</b> of components${ambiguous ? ` · <span class="warn">${ambiguous} ambiguous</span>` : ''}</p></div>
      <div class="filters" role="group" aria-label="Filter by library">${ids.map((k) => `<button data-filter="${esc(k)}" class="${hidden.has(k) ? '' : 'on'}" aria-pressed="${!hidden.has(k)}" style="--lib:${libOf(k).color}"><span class="dot" aria-hidden="true"></span>${esc(libOf(k).label)}</button>`).join('')}</div>
      <div class="tabs" role="tablist" aria-label="Page map views">${[['components', 'Components'], ['tree', 'Tree'], ['page', 'Page info']].map(([k, l]) => `<button role="tab" id="cl-tab-${k}" data-tab="${k}" class="${mapTab === k ? 'on' : ''}" aria-selected="${mapTab === k}" aria-controls="cl-map-body" tabindex="${mapTab === k ? 0 : -1}">${l}</button>`).join('')}</div>
      <div class="body" id="cl-map-body" role="tabpanel" aria-labelledby="cl-tab-${mapTab}" tabindex="0">${body}</div>`;
    if (focusSel) panel.querySelector(focusSel)?.focus();
    panel._groups = groups;
    panel._export = () => exportJson(s, info, groupByComponent(s.found));
  }

  // Re-rendering replaces the panel's markup; put keyboard focus back on the same control.
  const FOCUS_KEYS = ['act', 'tab', 'filter', 'group', 'node', 'heading', 'landmark'];
  function focusKey(el) {
    if (!el || !panel?.contains(el)) return null;
    const k = FOCUS_KEYS.find((key) => el.dataset?.[key] != null);
    return k ? `[data-${k}="${CSS.escape(el.dataset[k])}"]` : null;
  }

  // Enter/Space on role=button rows, arrow keys between tabs.
  function onPanelKey(e) {
    const t = e.target;
    if (t.getAttribute?.('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const tabs = [...panel.querySelectorAll('[role="tab"]')];
      const next = tabs[(tabs.indexOf(t) + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      e.preventDefault();
      next?.focus();
      next?.click();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute?.('role') === 'button' && t.localName !== 'button') {
      e.preventDefault();
      t.click();
    }
  }

  const cursor = new Map();
  function onPanelClick(e) {
    const t = e.target.closest('[data-act],[data-tab],[data-filter],[data-group],[data-node],[data-heading],[data-landmark]');
    if (!t) return;
    const d = t.dataset;
    if (d.act === 'close') return setFeature('map', false);
    if (d.act === 'rescan') { lastScan = scan(); return renderMap(); }
    if (d.act === 'outline') { setFeature('outline', !state.outline); return renderMap(); }
    if (d.act === 'export') {
      const lbl = t.querySelector('.lbl') || t; // keep the icon, swap only the label text
      navigator.clipboard.writeText(panel._export()).then(() => { lbl.textContent = 'Copied'; setTimeout(() => (lbl.textContent = 'Copy JSON'), 1200); },
        () => { lbl.textContent = 'Copy failed'; });
      return;
    }
    if (d.tab) { mapTab = d.tab; return renderMap(); }
    if (d.filter) { hidden.has(d.filter) ? hidden.delete(d.filter) : hidden.add(d.filter); return renderMap(); }
    if (d.group) {
      const g = panel._groups[+d.group];
      const n = ((cursor.get(g.name) ?? -1) + 1) % g.els.length;
      cursor.set(g.name, n);
      return flash(g.els[n]);
    }
    if (d.node) return flash(panel._nodes[+d.node]);
    if (d.heading) return flash(panel._info.headings[+d.heading].el);
    if (d.landmark) return flash(panel._info.landmarks[+d.landmark].el);
  }

  function setMap(on) {
    if (on) {
      panel = document.createElement('div');
      panel.className = 'panel';
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', 'cl-map-title');
      panel.addEventListener('click', onPanelClick);
      panel.addEventListener('keydown', onPanelKey);
      root.append(panel);
      lastScan = scan();
      renderMap();
    } else {
      panel?.remove();
      panel = null;
    }
  }

  // ---------- state + messaging ----------
  const SETTERS = { hover: setHover, outline: setOutline, map: setMap };
  function setFeature(feature, on) {
    if (!SETTERS[feature] || state[feature] === on) return;
    state[feature] = on;
    SETTERS[feature](on);
  }

  // Saving on the options page updates open inspected tabs without a reload.
  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area !== 'local' || !changes['cl.config']) return;
    applyConfig(changes['cl.config'].newValue || null);
    if (state.outline) drawOutlines();
    if (panel) { lastScan = scan(); renderMap(); }
  });

  // Enabled libraries left out here because they are limited to other sites.
  const elsewhere = () => CONFIG.libraries.filter((l) => l.enabled && !RULES.appliesTo(l, location.host)).length;

  // Presets the user hasn't added that match this page, for the popup. Elements
  // one of the user's own libraries already names don't count. A preset added
  // for other sites only counts as not added, so the popup can offer it here.
  function suggestPresets() {
    if (!globalThis.__CL_SUGGEST__) return { suggestions: [] };
    const t0 = performance.now();
    const answer = ask('cl:scan');
    const frameworks = ask('cl:detect');
    if (answer.framework) frameworks[answer.framework] = true;
    const all = document.querySelectorAll('*'); // same order the bridge saw
    const dev = new Map((answer.items || []).map((it) => [it.i, { ...it, framework: answer.framework }]));
    const suggestions = globalThis.__CL_SUGGEST__({
      elements: all,
      devAt: (i) => dev.get(i) || null,
      frameworks,
      have: new Set(CONFIG.libraries.filter((l) => RULES.appliesTo(l, location.host)).map((l) => l.id)),
      claimed: (el, d) => {
        const info = classify(el, d);
        return Boolean(info && info.library !== 'custom');
      },
    });
    return { suggestions, frameworks, ms: Math.round(performance.now() - t0) };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.cmd === 'suggest') return void reply(suggestPresets());
    if (msg.cmd === 'set') setFeature(msg.feature, msg.on);
    if (msg.cmd === 'toggle') setFeature(msg.feature, !state[msg.feature]);
    reply({ ...state, host: location.host });
  });

  globalThis.__CL__ = { classify, scan, suggestPresets, state, applyConfig, libraries: () => LIB_IDS.map((id) => ({ id, ...libOf(id) })) };
})();
