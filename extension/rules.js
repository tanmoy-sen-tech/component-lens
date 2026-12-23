// Rule engine shared by the content script, the options page and the popup.
// The only place that knows the config and rule syntax: validate, compile, match.
//
// A library is matched by its rule lines and, optionally, by a component list
// generated from source code (see scripts/build-pack.mjs).
//
// Tiers (higher wins, then component over directive, then library order):
//   3  class name      class:Name, class:Prefix*, or a dev-mode name in the component list
//   2  exact           any CSS selector, or a selector from the component list
//   1  prefix          foo-*   [foo*]   .Foo*
(() => {
  const LIMITS = { libraries: 30, lines: 200, lineLength: 300, name: 60, components: 5000, text: 300, sites: 50 };
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const SLUG = /^[a-z0-9-]+$/;
  const TAG = /^[a-z][a-z0-9-]*$/;
  const ATTR = /^[a-z_:][a-z0-9_.:-]*$/;
  const CLASS_NAME = /^[A-Za-z_$][\w$]*$/;
  const TIER = { class: 3, exact: 2, prefix: 1 };
  // A single bare attribute selector ([acmeTooltip], [data-x="y"]) marks a directive.
  const BARE_ATTR = /^(\[[^\]]+\])+$/;
  const COMPONENT_RULE = 'component list';

  // A site a library is limited to: a host, optionally *. for its subdomains and
  // :port for one port (localhost:4200). No port means any port.
  const SITE = /^(\*\.)?([a-z0-9-]+\.)*[a-z0-9-]+(:\d{1,5})?$/;

  // "https://App.Acme.com/path" -> "app.acme.com"; anything else is left for SITE to reject.
  function normalizeSite(raw) {
    return String(raw ?? '').trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/[/?#].*$/, '');
  }

  // host: location.host, such as "app.acme.com" or "localhost:4200".
  function siteMatches(pattern, host) {
    const h = String(host || '').toLowerCase();
    const [pat, port] = pattern.split(':');
    const [name, hostPort = ''] = h.split(':');
    if (port !== undefined && port !== hostPort) return false;
    if (pat.startsWith('*.')) return name === pat.slice(2) || name.endsWith(pat.slice(1));
    return name === pat;
  }

  // A library with no sites applies everywhere.
  const appliesTo = (lib, host) => !lib.sites?.length || lib.sites.some((p) => siteMatches(p, host));

  // What a fresh install starts with: no libraries, unclaimed components shown as Custom.
  const DEFAULT_CONFIG = { version: 1, libraries: [], custom: { enabled: true, color: '#ea580c' } };

  // Colours handed to a library that has none (a new card, or a pack without colours).
  const PALETTE = ['#2563eb', '#db2777', '#16a34a', '#ca8a04', '#0891b2', '#9333ea', '#dc2626', '#4d7c0f'];

  // The first palette colour not in `used`; once all are taken, the least used one.
  function pickColor(used) {
    const free = PALETTE.find((c) => !used.includes(c));
    if (free) return free;
    const count = (c) => used.filter((u) => u === c).length;
    return PALETTE.reduce((best, c) => (count(c) < count(best) ? c : best));
  }

  function cssError(selector) {
    try {
      document.createDocumentFragment().querySelector(selector);
      return null;
    } catch {
      // The browser's message only repeats the selector, so it adds nothing.
      return 'Not a valid CSS selector';
    }
  }

  // One line -> { type, text, ... } | { error } | null (blank or comment).
  function parseRule(raw, field = 'match') {
    const text = String(raw ?? '').trim();
    if (!text || text.startsWith('#')) return null;
    let m;
    if ((m = text.match(/^token:(.*)$/))) {
      if (field !== 'match') return { text, error: 'token: rules belong in Match, not Exclude' };
      if (!/^--[\w-]*$/.test(m[1])) return { text, error: 'token: needs a custom-property prefix, e.g. token:--acme-' };
      return { type: 'token', text, prefix: m[1] };
    }
    if ((m = text.match(/^class:(.*)$/))) {
      const cm = m[1].match(/^([A-Za-z_$][\w$]*)(\*)?$/);
      if (!cm) return { text, error: 'class: needs a class name or prefix, e.g. class:Acme* or class:AcmeCard' };
      return { type: 'class', text, name: cm[1], prefix: Boolean(cm[2]) };
    }
    if ((m = text.match(/^([a-zA-Z][\w-]*)\*$/))) return { type: 'tagPrefix', text, prefix: m[1].toLowerCase() };
    if ((m = text.match(/^\[([^\]=\s*]+)\*\]$/))) return { type: 'attrPrefix', text, prefix: m[1].toLowerCase() };
    if ((m = text.match(/^\.([\w-]+)\*$/))) return { type: 'classTokenPrefix', text, prefix: m[1] };
    const error = cssError(text);
    return error ? { text, error } : { type: 'css', text };
  }

  const toLines = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []).map((s) => String(s));
  const str = (v, max = LIMITS.text) => (typeof v === 'string' ? v.slice(0, max) : '');

  // A generated component list is untrusted data too: keep only well-formed
  // entries, so a hand-edited or hostile pack can't smuggle anything through.
  function cleanComponents(list, where, warnings) {
    if (list === undefined || list === null) return undefined;
    if (!Array.isArray(list)) {
      warnings.push({ ...where, field: 'components', message: 'components must be an array; ignored' });
      return undefined;
    }
    const out = [];
    let dropped = 0;
    for (const c of list.slice(0, LIMITS.components)) {
      const parts = Array.isArray(c?.parts)
        ? c.parts.slice(0, 10).map((p) => ({
          tag: typeof p?.tag === 'string' && TAG.test(p.tag) ? p.tag : null,
          attrs: Array.isArray(p?.attrs) ? p.attrs.filter((a) => typeof a === 'string' && ATTR.test(a)).slice(0, 10) : [],
        })).filter((p) => p.tag || p.attrs.length)
        : [];
      if (!c || !CLASS_NAME.test(c.className || '') || !parts.length) { dropped++; continue; }
      out.push({
        kind: c.kind === 'directive' ? 'directive' : 'component',
        className: c.className,
        selector: str(c.selector) || c.className,
        parts,
        ...(typeof c.file === 'string' ? { file: str(c.file) } : {}),
      });
    }
    if (list.length > LIMITS.components) warnings.push({ ...where, field: 'components', message: `Only the first ${LIMITS.components} components are kept` });
    if (dropped) warnings.push({ ...where, field: 'components', message: `${dropped} malformed component entr${dropped > 1 ? 'ies' : 'y'} dropped` });
    return out;
  }

  // Untrusted input (storage, imported packs) -> a clean config plus problems.
  // Unknown keys are dropped; nothing here is ever evaluated as code.
  // Colour is optional: a library without one gets its colour from
  // options.knownColors (id -> hex, e.g. the libraries already saved) or else
  // a palette colour that no other library uses yet.
  function validateConfig(input, options = {}) {
    const errors = [];
    const warnings = [];
    const src = input && typeof input === 'object' ? input : {};
    const libsIn = Array.isArray(src.libraries) ? src.libraries : [];
    if (!Array.isArray(src.libraries)) errors.push({ message: 'A pack or config needs a "libraries" array' });
    if (libsIn.length > LIMITS.libraries) errors.push({ message: `At most ${LIMITS.libraries} libraries` });
    const seen = new Set();
    const libraries = libsIn.slice(0, LIMITS.libraries).map((lib, index) => {
      const l = lib && typeof lib === 'object' ? lib : {};
      const where = { index, lib: typeof l.name === 'string' && l.name ? l.name : `Library ${index + 1}` };
      const name = typeof l.name === 'string' ? l.name.trim().slice(0, LIMITS.name) : '';
      if (!name) errors.push({ ...where, field: 'name', message: 'Name is required' });
      const id = typeof l.id === 'string' ? l.id : '';
      if (!SLUG.test(id)) errors.push({ ...where, field: 'id', message: 'Id must be lowercase letters, digits and dashes' });
      else if (id === 'custom') errors.push({ ...where, field: 'id', message: '"custom" is reserved' });
      else if (seen.has(id)) errors.push({ ...where, field: 'id', message: `Duplicate id "${id}"` });
      seen.add(id);
      const color = typeof l.color === 'string' && HEX.test(l.color) ? l.color.toLowerCase() : null;
      const hasColor = l.color !== undefined && l.color !== null && l.color !== '';
      if (hasColor && !color) warnings.push({ ...where, field: 'color', message: `"${String(l.color).slice(0, 20)}" is not a hex colour like #2563eb, so one was picked` });
      const out = { id, name, color, enabled: l.enabled !== false, match: [], exclude: [] };
      if (typeof l.pack === 'string' && l.pack.trim()) out.pack = str(l.pack.trim(), LIMITS.name);
      if (typeof l.builtAt === 'string') out.builtAt = str(l.builtAt, 40);
      for (const field of ['match', 'exclude']) {
        const lines = toLines(l[field]);
        if (lines.length > LIMITS.lines) errors.push({ ...where, field, message: `At most ${LIMITS.lines} lines` });
        lines.slice(0, LIMITS.lines).forEach((line, li) => {
          if (line.length > LIMITS.lineLength) {
            errors.push({ ...where, field, line: li, message: `Line longer than ${LIMITS.lineLength} characters` });
            return;
          }
          const rule = parseRule(line, field);
          // Comments are kept so a saved or exported list reads as it was typed.
          if (!rule) {
            if (line.trim().startsWith('#')) out[field].push(line.trim());
            return;
          }
          if (rule.error) errors.push({ ...where, field, line: li, text: rule.text, message: rule.error });
          out[field].push(rule.text);
        });
      }
      if (l.sites !== undefined && l.sites !== null) {
        const sites = [...new Set(toLines(l.sites).map(normalizeSite).filter(Boolean))];
        if (sites.length > LIMITS.sites) errors.push({ ...where, field: 'sites', message: `At most ${LIMITS.sites} sites` });
        for (const site of sites) if (!SITE.test(site)) errors.push({ ...where, field: 'sites', text: site, message: `"${site}" is not a site, e.g. acme.com, *.acme.com or localhost:4200` });
        if (sites.length) out.sites = sites.slice(0, LIMITS.sites);
      }
      const components = cleanComponents(l.components, where, warnings);
      if (components) out.components = components;
      return out;
    });
    // Second pass, so a picked colour avoids every colour the input sets itself.
    const known = options.knownColors || {};
    const knownColor = (id) => (Object.hasOwn(known, id) && HEX.test(known[id]) ? known[id].toLowerCase() : null);
    const used = [...Object.values(known).filter((c) => HEX.test(c)).map((c) => c.toLowerCase()), ...libraries.map((l) => l.color).filter(Boolean)];
    for (const lib of libraries) {
      if (lib.color) continue;
      lib.color = knownColor(lib.id) || pickColor(used);
      used.push(lib.color);
    }
    const c = src.custom && typeof src.custom === 'object' ? src.custom : {};
    const custom = { enabled: c.enabled !== false, color: typeof c.color === 'string' && HEX.test(c.color) ? c.color.toLowerCase() : DEFAULT_CONFIG.custom.color };
    const pack = typeof src.name === 'string' && src.name.trim() ? str(src.name.trim(), LIMITS.name) : null;
    return { config: { version: 1, libraries, custom }, pack, errors, warnings };
  }

  // ---------- compile ----------
  function indexComponents(entries) {
    const byTag = new Map();
    const byAttr = new Map();
    const byClass = new Map();
    for (const entry of entries || []) {
      byClass.set(entry.className, entry);
      for (const part of entry.parts) {
        if (part.tag && !part.attrs.length) {
          if (!byTag.has(part.tag)) byTag.set(part.tag, []);
          byTag.get(part.tag).push(entry);
        } else if (part.attrs.length) {
          const key = part.attrs[0];
          if (!byAttr.has(key)) byAttr.set(key, []);
          byAttr.get(key).push({ entry, part });
        }
      }
    }
    return { byTag, byAttr, byClass };
  }

  function compileRules(lines, field) {
    const set = { css: [], tagPrefixes: [], attrPrefixes: [], classTokenPrefixes: [], classExact: new Map(), classPrefixes: [], tokenPrefixes: [] };
    for (const line of lines) {
      const r = parseRule(line, field);
      if (!r || r.error) continue;
      if (r.type === 'css') set.css.push(r);
      else if (r.type === 'tagPrefix') set.tagPrefixes.push(r);
      else if (r.type === 'attrPrefix') set.attrPrefixes.push(r);
      else if (r.type === 'classTokenPrefix') set.classTokenPrefixes.push(r);
      else if (r.type === 'class') (r.prefix ? set.classPrefixes.push(r) : set.classExact.set(r.name, r));
      else if (r.type === 'token') set.tokenPrefixes.push(r.prefix);
    }
    // Each line is matched on its own: Chrome auto-closes an unterminated
    // string, bracket or comment at the end of a selector, so joining lines
    // into one list would let one typo swallow every line after it.
    return set;
  }

  // host: the page's location.host; libraries limited to other sites are left
  // out. Without a host (the popup's suggestions) every enabled library is kept.
  function compile(config, { host } = {}) {
    const libs = config.libraries
      .filter((l) => l.enabled && (host === undefined || appliesTo(l, host)))
      .map((l, order) => ({
        id: l.id, name: l.name, color: l.color, order,
        match: compileRules(l.match, 'match'),
        exclude: compileRules(l.exclude, 'exclude'),
        components: l.components?.length ? indexComponents(l.components) : null,
        componentCount: l.components?.length || 0,
      }));
    return { libs, custom: config.custom };
  }

  // ---------- match ----------
  // ctx: { el, tag, attrNames: string[] (lowercased), attrSet: Set, classes: string[], devNames: [{name, component}] }
  function contextFor(el, dev) {
    const attrNames = el.getAttributeNames().map((a) => a.toLowerCase());
    const devNames = [];
    if (dev?.component) devNames.push({ name: dev.component, component: true });
    for (const d of dev?.directives || []) if (d && d !== dev?.component) devNames.push({ name: d, component: false });
    return { el, tag: el.localName, attrNames, attrSet: new Set(attrNames), classes: [...(el.classList || [])], devNames };
  }

  // The component a class token names. BEM modifiers (--x) after the prefix are
  // dropped and BEM elements (__x) kept: cmp-teaser--dark -> cmp-teaser,
  // cds--btn--primary -> cds--btn, cmp-image__link stays. A CamelCase name ends
  // at the next dash, whether the prefix itself is CamelCase or a namespace:
  // MuiButton-colorPrimary -> MuiButton, mantine-Button-root -> mantine-Button.
  const dashed = (prefix) => /[-_]$/.test(prefix);
  function tokenName(token, prefix) {
    let rest = token.slice(prefix.length).split('--')[0];
    if (!dashed(prefix) || /^[A-Z]/.test(rest)) {
      const dash = rest.indexOf('-');
      if (dash >= 0) rest = rest.slice(0, dash);
    }
    return rest ? prefix + rest : token;
  }

  // A token that cannot name a component: a state or utility after a namespace
  // (w--current, govuk-!-margin-0, p-0), where the text after the prefix does
  // not start with a letter.
  function namesNothing(token, prefix) {
    const rest = token.slice(prefix.length);
    return dashed(prefix) ? !/^[A-Za-z]/.test(rest) : /^[^A-Za-z_-]/.test(rest);
  }

  // Of an element's matching class tokens, the one that names its component.
  // CamelCase prefix (MUI): the last "-root" token, as MUI lists the outermost
  // component last. Namespace prefix: a CamelCase component token if there is one
  // (mantine-Button-root over mantine-focus-auto). Then the first block, then
  // the first BEM element.
  // A prefix that is a bare lowercase word (.btn*, .table*, .card*) matches the word
  // itself and its -/_ or CamelCase variants, not a longer word: .table* takes
  // table and table-striped but not tablet:grid. Other prefixes match as typed.
  const wordEnd = (token, prefix) => !/^[a-z]+$/.test(prefix) || token.length === prefix.length || /^[^a-z]/.test(token[prefix.length]);

  // A page-builder instance class: et_pb_text_0, et_pb_shop_item_0_0,
  // et_pb_contact_form_0_tb_footer. Group 1 is the component it numbers.
  const NUMBERED = /^(.*[A-Za-z])(?:_\d+)+(?:_[a-z]+)*$/;
  const unnumbered = (t) => t.match(NUMBERED)?.[1];

  // `others` are the element's classes outside the prefix. The result may be a
  // name that is not itself one of the tokens (et_pb_shop_item from _0_0).
  function bestToken(tokens, prefix, others = []) {
    const usable = tokens.filter((t) => !namesNothing(t, prefix));
    if (!usable.length) return null;
    if (!dashed(prefix)) {
      const roots = usable.filter((t) => t.endsWith('-root'));
      if (roots.length) return roots[roots.length - 1];
    }
    // Generated CSS-in-JS classes (Stitches: nextui-c-fdHeMm) name nothing a
    // person wrote; use one only when the element has no readable token.
    const readable = usable.filter((t) => !/(^|-)c-[A-Za-z0-9]{4,}/.test(t.slice(prefix.length)));
    const named = readable.length ? readable : usable;
    // Page builders number each instance (et_pb_module et_pb_text et_pb_text_0):
    // the token that has a numbered copy names the component, and a numbered
    // token on its own names it without the number. Wrapper and style classes
    // (et_pb_module, et_pb_with_border) are never numbered, so they lose.
    const indexed = named.filter((t) => tokens.some((o) => o.length > t.length && o.startsWith(t) && /^[-_]\d+(_[a-z]+)*$/.test(o.slice(t.length))));
    if (indexed.length) return indexed[0];
    const numbered = named.map(unnumbered).find(Boolean);
    if (numbered) return numbered;
    // Add-on modules in an underscore namespace carry only its wrapper classes
    // and number their own: et_pb_module dipi_carousel_child_0 is dipi_carousel_child.
    if (prefix.endsWith('_')) {
      const addon = others.map(unnumbered).find(Boolean);
      if (addon) return addon;
    }
    const camel = named.filter((t) => /^[A-Z]/.test(t.slice(prefix.length)));
    const pool = dashed(prefix) && camel.length ? camel : named;
    return pool.find((t) => !tokenName(t, prefix).includes('__')) || pool[0];
  }

  function prefixHits(set, ctx, hits) {
    for (const r of set.tagPrefixes) if (ctx.tag.startsWith(r.prefix)) hits.push({ tier: TIER.prefix, kind: 'component', rule: r.text });
    for (const r of set.attrPrefixes) {
      // Named by the attribute it found: [mat*] on <button mat-flat-button> is mat-flat-button.
      const attr = ctx.attrNames.find((a) => a.startsWith(r.prefix));
      if (attr) hits.push({ tier: TIER.prefix, kind: 'directive', rule: r.text, name: attr });
    }
    for (const r of set.classTokenPrefixes) {
      const mine = ctx.classes.filter((c) => c.startsWith(r.prefix) && wordEnd(c, r.prefix));
      const token = mine.length && bestToken(mine, r.prefix, ctx.classes.filter((c) => !c.startsWith(r.prefix)));
      if (token) hits.push({ tier: TIER.prefix, kind: 'component', rule: r.text, name: token.startsWith(r.prefix) ? tokenName(token, r.prefix) : token });
    }
  }

  function classHits(set, ctx, hits) {
    for (const { name, component } of ctx.devNames) {
      const r = set.classExact.get(name) || set.classPrefixes.find((p) => name.startsWith(p.name));
      if (r) hits.push({ tier: TIER.class, kind: component ? 'component' : 'directive', rule: r.text, name });
    }
  }

  function cssHits(set, ctx, hits) {
    for (const r of set.css) {
      let hit = false;
      try { hit = ctx.el.matches(r.text); } catch { continue; }
      if (!hit) continue;
      hits.push({ tier: TIER.exact, kind: BARE_ATTR.test(r.text) ? 'directive' : 'component', rule: r.text });
      return;
    }
  }

  function componentHits(lib, ctx, hits) {
    const index = lib.components;
    if (!index) return;
    const named = new Set();
    for (const { name, component } of ctx.devNames) {
      const entry = index.byClass.get(name);
      if (entry) {
        named.add(entry);
        hits.push({ tier: TIER.class, kind: component ? 'component' : entry.kind, rule: COMPONENT_RULE, entry });
      }
    }
    const found = new Set(index.byTag.get(ctx.tag) || []);
    for (const a of ctx.attrNames) {
      for (const { entry, part } of index.byAttr.get(a) || []) {
        if ((!part.tag || part.tag === ctx.tag) && part.attrs.every((x) => ctx.attrSet.has(x))) found.add(entry);
      }
    }
    for (const entry of found) if (!named.has(entry)) hits.push({ tier: TIER.exact, kind: entry.kind, rule: COMPONENT_RULE, entry });
  }

  function hitsFor(lib, ctx) {
    const hits = [];
    classHits(lib.match, ctx, hits);
    componentHits(lib, ctx, hits);
    cssHits(lib.match, ctx, hits);
    prefixHits(lib.match, ctx, hits);
    return hits;
  }

  function excluded(lib, ctx) {
    const hits = [];
    classHits(lib.exclude, ctx, hits);
    cssHits(lib.exclude, ctx, hits);
    prefixHits(lib.exclude, ctx, hits);
    return hits.length ? hits[0].rule : null;
  }

  // Strongest first: tier, then component before directive.
  const rank = (h) => h.tier * 2 + (h.kind === 'component' ? 1 : 0);
  const byStrength = (a, b) => rank(b) - rank(a);

  globalThis.__CL_RULES__ = { LIMITS, TIER, DEFAULT_CONFIG, PALETTE, pickColor, parseRule, validateConfig, siteMatches, appliesTo, compile, contextFor, hitsFor, excluded, rank, byStrength };
})();
