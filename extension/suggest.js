// Component Lens: preset suggestions (isolated world, loaded before content.js).
// Runs every preset the user has not added yet over the page and ranks the ones
// that match, so the popup can say "this page looks like MUI" and add it in one
// click. Nothing is saved or sent anywhere: the result goes to the popup only.
(() => {
  if (globalThis.__CL_SUGGEST__) return;
  const RULES = globalThis.__CL_RULES__;
  const PRESETS = globalThis.__CL_PRESETS__ || [];

  // Presets in these groups only fit pages built with that framework.
  const FRAMEWORK = { React: 'react', Angular: 'angular', Vue: 'vue' };
  const MAX_ELEMENTS = 6000; // bigger pages are sampled evenly
  const MIN_ELEMENTS = 3; // a preset must claim at least this many elements
  const MIN_NAMES = 2; // ...and name at least this many different components
  // (a preset's own minMatches lowers both, for marks no other library uses)
  const MAX_SUGGESTIONS = 3;
  // A preset whose elements are mostly another, better-ranked preset's is the
  // same library seen twice (Ant Design and Ant Design Vue share .ant-*).
  const OVERLAP = 0.5;

  let candidates = null;
  const compiled = () =>
    (candidates ||= PRESETS.map((preset) => {
      const { config } = RULES.validateConfig({ libraries: preset.libraries });
      return { preset, lib: RULES.compile(config).libs[0] };
    }).filter((c) => c.lib));

  const label = (hit, el) => hit.entry?.className || hit.name || (hit.kind === 'directive' ? hit.rule : `<${el.localName}>`);

  // 2: the page runs this preset's framework. 1: framework-neutral preset, or no
  // framework detected. 0: the page runs a different framework.
  function fit(group, frameworks) {
    const fw = FRAMEWORK[group];
    if (!fw) return 1;
    if (frameworks[fw]) return 2;
    return Object.values(FRAMEWORK).some((f) => frameworks[f]) ? 0 : 1;
  }

  // elements: document.querySelectorAll('*'); devAt(i): the bridge's names for
  // element i or null; have: ids already in the user's list; claimed(el, dev):
  // true when one of the user's own libraries already names the element.
  globalThis.__CL_SUGGEST__ = function suggest({ elements, devAt = () => null, frameworks = {}, have = new Set(), claimed = () => false }) {
    const signed = (c) => {
      if (!c.preset.signature) return true;
      try { return Boolean(document.querySelector(c.preset.signature)); } catch { return false; }
    };
    const pool = compiled().filter((c) => !have.has(c.lib.id) && fit(c.preset.group, frameworks) > 0 && signed(c));
    const stats = new Map(pool.map((c) => [c, { count: 0, names: new Map(), els: new Set() }]));
    const stride = Math.max(1, Math.ceil(elements.length / MAX_ELEMENTS));
    for (let i = 0; i < elements.length; i += stride) {
      const el = elements[i];
      if (el.localName === 'cl-lens-root') continue;
      const dev = devAt(i);
      if (claimed(el, dev)) continue;
      const ctx = RULES.contextFor(el, dev);
      for (const c of pool) {
        const hits = RULES.hitsFor(c.lib, ctx);
        if (!hits.length || RULES.excluded(c.lib, ctx)) continue;
        hits.sort(RULES.byStrength);
        const s = stats.get(c);
        const name = label(hits[0], el);
        s.count++;
        s.els.add(i);
        s.names.set(name, (s.names.get(name) || 0) + 1);
      }
    }

    const ranked = pool
      .map((c) => ({ c, s: stats.get(c), fit: fit(c.preset.group, frameworks) }))
      .filter(({ c, s }) => {
        const min = c.preset.minMatches;
        return s.count >= (min ?? MIN_ELEMENTS) && s.names.size >= Math.min(min ?? MIN_NAMES, MIN_NAMES);
      })
      .sort((a, b) => b.fit - a.fit || b.s.count - a.s.count);
    const kept = [];
    for (const r of ranked) {
      const shared = (k) => [...r.s.els].filter((i) => k.s.els.has(i)).length;
      if (kept.some((k) => shared(k) >= r.s.count * OVERLAP)) continue;
      kept.push(r);
      if (kept.length === MAX_SUGGESTIONS) break;
    }
    return kept.map(({ c, s, fit: f }) => ({
      id: c.lib.id,
      name: c.preset.name,
      group: c.preset.group,
      color: c.lib.color,
      count: s.count * stride,
      estimated: stride > 1,
      names: [...s.names].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n),
      framework: f === 2,
    }));
  };
})();
