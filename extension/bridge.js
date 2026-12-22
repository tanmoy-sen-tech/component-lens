// Runs in the page's MAIN world. The content script cannot see page globals, so
// it asks this bridge (over synchronous DOM events) for real component names:
// - Angular: the dev-mode `ng` debug API (class names, directives, inputs).
// - React: the fiber React keeps on each DOM node (component names and props).
// Angular production builds drop `ng`; React production builds minify names, so
// only components with an explicit displayName (Radix, many UI kits) survive.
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

  // ---------- React ----------
  // The fiber key is __reactFiber$<random> (React 17+) or __reactInternalInstance$<random>.
  function fiberOf(el) {
    // Own keys only: a for-in would walk every inherited DOM property of every node.
    for (const key of Object.keys(el)) if (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$')) return el[key];
    return null;
  }

  // A minified name (e, Zt, xA) says nothing, so only readable ones count.
  const READABLE = /^[A-Z][\w$.]{2,}$/;
  function reactName(type) {
    if (!type || typeof type === 'string') return null;
    if (typeof type === 'object') {
      if (type._context || type.$$typeof === Symbol.for('react.lazy')) return null; // providers, consumers, lazy
      if (type.displayName) return type.displayName;
      return reactName(type.render || type.type); // forwardRef, memo
    }
    const name = type.displayName || type.name;
    return name && READABLE.test(name) && /[a-z]/.test(name) ? name : null;
  }

  // The components whose root DOM node is el, outermost first: climb from the
  // host fiber while each step is its parent's first child, stopping at the next
  // DOM element. <Button> -> <ButtonBase> -> <button> gives [Button, ButtonBase].
  const HOST = new Set([3, 5, 6, 26, 27]); // root, host component, text, hoistables
  const WRAPPER = /(Provider|Consumer|Context|Boundary)$/;
  const PLUMBING = /^Primitive\.|Slot(Clone|table)?(\.|$)/;
  function reactFor(el) {
    const fiber = fiberOf(el);
    if (!fiber) return null;
    const found = [];
    for (let cur = fiber, p = fiber.return; p && !HOST.has(p.tag) && p.child === cur; cur = p, p = p.return) {
      const name = reactName(p.type);
      if (name && found[0]?.name !== name) found.unshift({ name, props: p.memoizedProps });
    }
    // Context wrappers render no element of their own; Radix's Slot and Primitive.x
    // are plumbing under the named part (DialogTrigger), so they never name it.
    const named = found.filter((f) => !WRAPPER.test(f.name));
    const main = named.filter((f) => !PLUMBING.test(f.name));
    return main.length ? main : null;
  }

  function propsOf(props) {
    return Object.entries(props || {}).filter(([k]) => k !== 'children').slice(0, 16).map(([name, v]) => {
      let value;
      try { value = summarize(v); } catch { value = '‹unreadable›'; }
      return { name, value };
    });
  }

  function reactNames(el) {
    const found = reactFor(el);
    if (!found) return null;
    return {
      component: found[0].name,
      directives: found.slice(1).map((f) => f.name),
      _props: found[0].props,
    };
  }

  // Angular first; React only when the page has no dev-mode Angular.
  const angularOn = () => Boolean(ng()?.getComponent);
  const namesAny = (el) => (angularOn() ? namesFor(el) : reactNames(el));

  const answer = (payload) =>
    document.dispatchEvent(new CustomEvent('cl:answer', { detail: JSON.stringify(payload) }));

  // Whole-page scan. Index i matches document.querySelectorAll('*')[i]; the
  // content script runs the same query in the same tick, so the orders agree.
  document.addEventListener('cl:scan', () => {
    const angular = angularOn();
    const items = [];
    document.querySelectorAll('*').forEach((el, i) => {
      const n = angular ? namesFor(el) : reactNames(el);
      if (n) items.push({ i, component: n.component, directives: n.directives });
    });
    answer({ devMode: items.length > 0, framework: angular ? 'angular' : items.length ? 'react' : null, items });
  });

  // Which frameworks run the page, from what each leaves on DOM nodes in
  // production builds too: React fibers, Vue app and component handles,
  // Angular's ng-version. Used to pick between presets that share class names.
  document.addEventListener('cl:detect', () => {
    const found = { react: false, vue: false, angular: angularOn() || Boolean(document.querySelector('[ng-version]')) };
    if (document.querySelector('[data-v-app], [data-server-rendered]')) found.vue = true;
    const els = document.querySelectorAll('*');
    for (let i = 0; i < els.length && i < 3000 && !(found.react && found.vue); i++) {
      const el = els[i];
      if (!found.vue && ('__vue_app__' in el || '__vue__' in el || '__vueParentComponent' in el)) found.vue = true;
      if (!found.react && Object.keys(el).some((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$') || k.startsWith('__reactInternalInstance$') || k === '_reactRootContainer')) found.react = true;
    }
    answer(found);
  });

  // One element, marked by the content script with data-cl-query.
  document.addEventListener('cl:query', () => {
    const el = document.querySelector('[data-cl-query]');
    if (!el) return answer({ devMode: angularOn() });
    const angular = angularOn();
    const n = namesAny(el);
    window.$lens = el; // handy in the DevTools console
    answer({
      // React has no page-wide switch: an element counts when its own fiber names a component.
      devMode: angular || Boolean(n),
      framework: angular ? 'angular' : n ? 'react' : null,
      component: n?.component || null,
      directives: n?.directives || [],
      inputs: angular ? (n?._instances.component ? inputsOf(n._instances.component) : []) : propsOf(n?._props),
    });
  });
})();
