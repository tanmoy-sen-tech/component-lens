import { send, readConfig, CONFIG_KEY } from './inject.js';

const RULES = globalThis.__CL_RULES__;
const PRESETS = globalThis.__CL_PRESETS__ || [];
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const boxes = [...document.querySelectorAll('input[data-feature]')];

function showError(message) {
  const div = document.createElement('div');
  div.className = 'error';
  div.textContent = `Can't inspect this page: ${message}`;
  (document.getElementById('status') || document.body).append(div);
  boxes.forEach((b) => (b.disabled = true));
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

document.getElementById('edit').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// Legend: enabled libraries in priority order, then Custom.
async function renderLegend() {
  const { config } = RULES.validateConfig((await readConfig()) || RULES.DEFAULT_CONFIG);
  const legend = document.getElementById('legend');
  legend.replaceChildren();
  for (const { name, color } of [...config.libraries.filter((l) => l.enabled), ...(config.custom.enabled ? [{ name: 'Custom', color: config.custom.color }] : [])]) {
    const dot = el('i', { className: 'dot' });
    dot.setAttribute('aria-hidden', 'true');
    dot.style.background = color;
    legend.append(el('span', { className: 'legend-row' }, dot, name));
  }
  if (!config.libraries.some((l) => l.enabled)) {
    legend.prepend(el('span', { className: 'hint', textContent: 'No libraries yet: add a suggested preset, import a pack or add one under Edit libraries.' }));
  }
}
await renderLegend();

// Adds a preset to the saved libraries, last in the list, as the options page would.
// The rules come from this extension's own presets.js, never from the page.
async function addPreset(id) {
  const preset = PRESETS.find((p) => p.libraries[0].id === id);
  if (!preset) return 'Unknown preset';
  const { config } = RULES.validateConfig((await readConfig()) || RULES.DEFAULT_CONFIG);
  if (config.libraries.some((l) => l.id === id)) return null;
  if (config.libraries.length >= RULES.LIMITS.libraries) return `You already have ${RULES.LIMITS.libraries} libraries; remove one under Edit libraries first.`;
  config.libraries.push({ ...preset.libraries[0], enabled: true, pack: 'Preset' });
  const checked = RULES.validateConfig(config);
  if (checked.errors.length) return checked.errors[0].message;
  await chrome.storage.local.set({ [CONFIG_KEY]: checked.config });
  return null;
}

function renderSuggestions(list) {
  const wrap = document.getElementById('suggestWrap');
  const ul = document.getElementById('suggest');
  ul.replaceChildren();
  wrap.hidden = !list.length;
  for (const s of list) {
    const dot = el('i', { className: 'dot' });
    dot.setAttribute('aria-hidden', 'true');
    dot.style.background = s.color;
    const count = `${s.estimated ? '≈' : ''}${s.count.toLocaleString()} element${s.count === 1 ? '' : 's'}`;
    const button = el('button', { type: 'button', textContent: 'Add' });
    button.setAttribute('aria-label', `Add the ${s.name} preset`);
    const small = el('small', { textContent: `${count} · ${s.names.join(', ')}`, title: s.names.join(', ') });
    button.addEventListener('click', async () => {
      button.disabled = true;
      const error = await addPreset(s.id).catch((err) => err.message);
      if (error) {
        button.disabled = false;
        small.textContent = error;
        return;
      }
      button.textContent = 'Added';
      small.textContent = 'Added. Turn on outlines to see it.';
      await renderLegend();
    });
    ul.append(el('li', {}, dot, el('div', { className: 'meta' }, el('b', { textContent: s.name }), small), button));
  }
  if (list.length) ul.append(el('li', { className: 'note', textContent: 'Matched by each preset\'s rules on this page. Check the result with outlines.' }));
}

try {
  const state = await send(tab.id, { cmd: 'state' });
  boxes.forEach((b) => (b.checked = Boolean(state?.[b.dataset.feature])));
  const result = await chrome.tabs.sendMessage(tab.id, { cmd: 'suggest' });
  renderSuggestions(result?.suggestions || []);
} catch (err) {
  showError(err.message);
}

boxes.forEach((box) =>
  box.addEventListener('change', async () => {
    try {
      const state = await send(tab.id, { cmd: 'set', feature: box.dataset.feature, on: box.checked });
      boxes.forEach((b) => (b.checked = Boolean(state?.[b.dataset.feature])));
      if (box.checked && box.dataset.feature !== 'outline') window.close();
    } catch (err) {
      showError(err.message);
    }
  }),
);
