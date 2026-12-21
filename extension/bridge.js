// Runs in the page's MAIN world. The content script cannot see page globals, so
// it asks this bridge (over synchronous DOM events) for what Angular's dev-mode
// `ng` debug API knows: real component and directive class names, and inputs.
// In a production build `ng` is absent and every answer says devMode: false.
(() => {
  if (window.__CL_BRIDGE__) return;
  window.__CL_BRIDGE__ = true;

  const ng = () => window.ng;
  const isSignal = (v) =>
    typeof v === 'function' && Object.getOwnPropertySymbols(v).some((s) => s.description === 'SIGNAL');

  function summarize(value, depth = 0) {
    if (isSignal(value)) {
      try { value = value(); } catch { return '‹signal›'; }
    }
    if (value === null || value === undefined) return String(value);
    if (typeof value === 'string') return value.length > 80 ? JSON.stringify(value.slice(0, 77) + '…') : JSON.stringify(value);
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (typeof value === 'function') return 'ƒ()';
    if (value instanceof Element) return `<${value.localName}>`;
    if (Array.isArray(value)) return depth ? `Array(${value.length})` : `[${value.slice(0, 4).map((v) => summarize(v, 1)).join(', ')}${value.length > 4 ? ', …' : ''}]`;
    if (typeof value === 'object') {
      if (depth) return value.constructor?.name && value.constructor.name !== 'Object' ? value.constructor.name : '{…}';
      const keys = Object.keys(value);
      return `{${keys.slice(0, 4).map((k) => `${k}: ${summarize(value[k], 1)}`).join(', ')}${keys.length > 4 ? ', …' : ''}}`;
    }
    return String(value);
  }

  function inputsOf(instance) {
    const def = instance?.constructor?.ɵcmp || instance?.constructor?.ɵdir;
    if (!def) return [];
    // declaredInputs maps public name -> class property name.
    const map = def.declaredInputs || def.inputs || {};
    return Object.entries(map).map(([publicName, prop]) => {
      const key = typeof prop === 'string' ? prop : publicName;
      let value;
      try { value = summarize(instance[key]); } catch { value = '‹unreadable›'; }
      return { name: publicName, value };
    });
  }

  function namesFor(el) {
    const api = ng();
    if (!api?.getComponent) return null;
    let component = null;
    let directives = [];
    try { component = api.getComponent(el); } catch {}
    try { directives = api.getDirectives(el) || []; } catch {}
    if (!component && !directives.length) return null;
    return {
      component: component?.constructor?.name || null,
      directives: directives.map((d) => d?.constructor?.name).filter(Boolean),
      _instances: { component, directives },
    };
  }

  const answer = (payload) =>
    document.dispatchEvent(new CustomEvent('cl:answer', { detail: JSON.stringify(payload) }));

  // Whole-page scan. Index i matches document.querySelectorAll('*')[i]; the
  // content script runs the same query in the same tick, so the orders agree.
  document.addEventListener('cl:scan', () => {
    const devMode = Boolean(ng()?.getComponent);
    const items = [];
    if (devMode) {
      document.querySelectorAll('*').forEach((el, i) => {
        const n = namesFor(el);
        if (n) items.push({ i, component: n.component, directives: n.directives });
      });
    }
    answer({ devMode, items });
  });

  // One element, marked by the content script with data-cl-query.
  document.addEventListener('cl:query', () => {
    const el = document.querySelector('[data-cl-query]');
    const devMode = Boolean(ng()?.getComponent);
    if (!el) return answer({ devMode });
    const n = devMode ? namesFor(el) : null;
    window.$lens = el; // handy in the DevTools console
    answer({
      devMode,
      component: n?.component || null,
      directives: n?.directives || [],
      inputs: n?._instances.component ? inputsOf(n._instances.component) : [],
    });
  });
})();
