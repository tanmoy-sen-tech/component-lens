import { send, readConfig } from './inject.js';

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const boxes = [...document.querySelectorAll('input[data-feature]')];

function showError(message) {
  const div = document.createElement('div');
  div.className = 'error';
  div.textContent = `Can't inspect this page: ${message}`;
  (document.getElementById('status') || document.body).append(div);
  boxes.forEach((b) => (b.disabled = true));
}

document.getElementById('edit').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// Legend: enabled libraries in priority order, then Custom.
const { config } = globalThis.__CL_RULES__.validateConfig((await readConfig()) || globalThis.__CL_RULES__.DEFAULT_CONFIG);
const legend = document.getElementById('legend');
for (const { name, color } of [...config.libraries.filter((l) => l.enabled), ...(config.custom.enabled ? [{ name: 'Custom', color: config.custom.color }] : [])]) {
  const span = document.createElement('span');
  span.className = 'legend-row';
  const dot = document.createElement('i');
  dot.className = 'dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.style.background = color;
  span.append(dot, name);
  legend.append(span);
}
if (!config.libraries.some((l) => l.enabled)) {
  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = 'No libraries yet: import a pack or add one under Edit libraries.';
  legend.prepend(hint);
}

try {
  const state = await send(tab.id, { cmd: 'state' });
  boxes.forEach((b) => (b.checked = Boolean(state?.[b.dataset.feature])));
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
