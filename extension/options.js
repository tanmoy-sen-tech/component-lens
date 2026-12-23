// Options page: edit, reorder, import and export the library list.
// All user text goes into the DOM through textContent / value, never innerHTML.
import { CONFIG_KEY, readConfig } from './inject.js';

const RULES = globalThis.__CL_RULES__;

const $ = (id) => document.getElementById(id);
const clone = (v) => JSON.parse(JSON.stringify(v));
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

let saved = null; // last saved (or default) config
let draft = null; // what the page is editing
let result = { errors: [], warnings: [] };
let changedElsewhere = false; // another tab saved while this page had unsaved edits

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

// Inline SVG icons (Lucide paths, 16px, stroke 1.5). Paths are constants,
// never user data, and are set with setAttribute, not innerHTML.
const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  up: ['m5 12 7-7 7 7', 'M12 19V5'],
  down: ['M12 5v14', 'm19 12-7 7-7-7'],
  copy: ['M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z', 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2'],
  trash: ['M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2', 'M10 11v6', 'M14 11v6'],
  error: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'M12 8v4', 'M12 16h.01'],
  warn: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
  pkg: ['m7.5 4.27 9 5.15', 'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z', 'm3.3 7 8.7 5 8.7-5', 'M12 22V12'],
  x: ['M18 6 6 18', 'm6 6 12 12'],
  layers: ['M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z', 'm22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65', 'm22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65'],
};
function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'i');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function status(text, kind = '') {
  // Skip identical updates so the live region doesn't re-announce on every keystroke.
  if ($('status').textContent === text && $('status').className === kind) return;
  $('status').textContent = text;
  $('status').className = kind;
}

// Compare normalised shapes, so typing and deleting a character isn't a change.
const dirty = () => JSON.stringify(cleaned()) !== JSON.stringify(saved);

// Validates and refreshes messages in place. It never rebuilds the cards, so
// keyboard focus and a click in progress survive.
function validate() {
  result = RULES.validateConfig(draft);
  const pageErrors = result.errors.filter((m) => m.index === undefined);
  $('save').disabled = result.errors.length > 0 || !dirty();
  $('export').disabled = result.errors.length > 0;
  $('export').title = result.errors.length ? 'Fix the problems first' : '';
  if (pageErrors.length) status(pageErrors.map((m) => m.message).join(' · '), 'err');
  else if (result.errors.length) status(`${result.errors.length} problem${result.errors.length > 1 ? 's' : ''} to fix before saving`, 'err');
  else if (dirty() && changedElsewhere) status('Libraries were changed in another tab. Save replaces them with yours; Revert loads them.', 'dirty');
  else if (dirty()) status('Unsaved changes', 'dirty');
  else status('All changes saved');
  for (const list of document.querySelectorAll('ul.msgs[data-field]')) {
    list.replaceWith(messagesFor(Number(list.dataset.index), list.dataset.field));
  }
  for (const area of document.querySelectorAll('textarea[data-field], input[data-field]')) {
    const bad = result.errors.some((m) => m.index === Number(area.dataset.index) && m.field === area.dataset.field);
    area.classList.toggle('bad', bad);
    area.setAttribute('aria-invalid', String(bad));
  }
}

function messagesFor(index, field) {
  const list = el('ul', { class: 'msgs', id: msgsId(index, field), 'data-index': index, 'data-field': field });
  const pick = (arr, cls) =>
    arr.filter((m) => m.index === index && m.field === field).forEach((m) =>
      list.append(el('li', { class: cls }, icon(cls === 'err' ? 'error' : 'warn'),
        el('span', {}, `${m.line !== undefined ? `Line ${m.line + 1}: ` : ''}${m.message}`))));
  pick(result.errors, 'err');
  pick(result.warnings, 'warn');
  return list;
}

const msgsId = (index, field) => `msgs-${index}-${field}`;
const fieldId = (index, field) => `lib-${index}-${field}`;

function rulesField(lib, index, field, label, placeholder) {
  const hasError = result.errors.some((m) => m.index === index && m.field === field);
  const area = el('textarea', {
    id: fieldId(index, field),
    value: lib[field].join('\n'),
    placeholder,
    spellcheck: false,
    class: hasError ? 'bad' : '',
    'aria-invalid': String(hasError),
    'aria-describedby': msgsId(index, field),
    'data-index': index,
    'data-field': field,
    oninput: (e) => { lib[field] = e.target.value.split('\n'); validate(); },
  });
  return el('div', { class: 'field' }, el('label', { class: 'f', htmlFor: area.id }, label), area, messagesFor(index, field));
}

// "Only on" sites: empty means every site. Typed as one line, split on spaces or commas.
const sitesLabel = (sites) => (!sites?.length ? '' : sites.length === 1 ? `Only on ${sites[0]}` : `Only on ${sites.length} sites`);
function sitesField(lib, index) {
  const hasError = result.errors.some((m) => m.index === index && m.field === 'sites');
  const id = fieldId(index, 'sites');
  const input = el('input', {
    type: 'text', id, value: (lib.sites || []).join(', '), spellcheck: false,
    placeholder: 'Every site. Or limit it: acme.com, *.acme.com, localhost:4200',
    class: `sites${hasError ? ' bad' : ''}`,
    'aria-invalid': String(hasError),
    'aria-describedby': `${msgsId(index, 'sites')} ${id}-note`,
    'data-index': index,
    'data-field': 'sites',
    oninput: (e) => {
      lib.sites = e.target.value.split(/[\s,]+/).filter(Boolean);
      const badge = e.target.closest('.card').querySelector('.sites-badge');
      badge.hidden = !lib.sites.length;
      badge.textContent = sitesLabel(lib.sites);
      validate();
    },
  });
  return el('div', { class: 'field only-on' },
    el('label', { class: 'f', htmlFor: id }, 'Only on'),
    input,
    el('span', { class: 'note', id: `${id}-note` }, 'Leave empty to use this library on every site. *.acme.com covers acme.com and its subdomains; a site without a port covers every port.'),
    messagesFor(index, 'sites'));
}

function move(index, delta) {
  const to = index + delta;
  if (to < 0 || to >= draft.libraries.length) return;
  const [lib] = draft.libraries.splice(index, 1);
  draft.libraries.splice(to, 0, lib);
  render();
}

// self: the library being renamed, whose own id must not count as taken.
function uniqueId(base, self = null) {
  const ids = new Set(draft.libraries.filter((l) => l !== self).map((l) => l.id));
  let id = base || 'library';
  for (let n = 2; ids.has(id) || id === 'custom'; n++) id = `${base || 'library'}-${n}`;
  return id;
}

function card(lib, index) {
  const nameMsgs = messagesFor(index, 'name');
  const idMsgs = messagesFor(index, 'id');
  const colorMsgs = messagesFor(index, 'color');
  const safeColor = /^#[0-9a-f]{6}$/i.test(lib.color) ? lib.color : '#6b7280';
  const label = lib.name || 'this library';
  return el('section', { class: `card${lib.enabled ? '' : ' off'}`, style: `--c:${safeColor}`, 'aria-label': `Library ${index + 1}: ${lib.name || 'unnamed'}` },
    el('div', { class: 'bar' },
      el('span', { class: 'rank' }, `#${index + 1}`),
      el('span', { class: 'dot', 'aria-hidden': 'true' }),
      el('span', { class: 'card-title', title: lib.name }, lib.name || 'Unnamed library'),
      lib.pack ? el('span', { class: 'badge', title: 'Imported from this pack' }, icon('pkg'), lib.pack) : null,
      lib.enabled ? null : el('span', { class: 'badge' }, 'Off'),
      el('span', { class: 'badge sites-badge', hidden: !lib.sites?.length, title: (lib.sites || []).join(', ') }, sitesLabel(lib.sites)),
      el('span', { class: 'spacer' }),
      el('label', { class: 'switch' }, el('input', { type: 'checkbox', checked: lib.enabled, onchange: (e) => { lib.enabled = e.target.checked; render(); } }), 'Enabled'),
      el('div', { class: 'actions' },
        el('button', { class: 'ghost icon', title: 'Move up', 'aria-label': `Move ${label} up`, 'data-move': 'up', disabled: index === 0, onclick: () => move(index, -1) }, icon('up')),
        el('button', { class: 'ghost icon', title: 'Move down', 'aria-label': `Move ${label} down`, 'data-move': 'down', disabled: index === draft.libraries.length - 1, onclick: () => move(index, 1) }, icon('down')),
        el('button', {
          class: 'ghost',
          onclick: () => {
            const copy = { ...clone(lib), name: `${lib.name} copy` };
            copy.id = uniqueId(slug(copy.name), copy);
            draft.libraries.splice(index + 1, 0, copy);
            render();
          },
        }, icon('copy'), 'Duplicate'),
        el('button', {
          class: 'ghost danger',
          onclick: () => { if (confirm(`Delete ${lib.name || 'this library'}?`)) { draft.libraries.splice(index, 1); render(); } },
        }, icon('trash'), 'Delete'),
      ),
    ),
    // .head groups name and id: the name handler finds input.id through it.
    el('div', { class: 'fields head' },
      el('div', { class: 'field' },
        el('label', { class: 'f', htmlFor: fieldId(index, 'name') }, 'Name'),
        el('input', {
          type: 'text', id: fieldId(index, 'name'), value: lib.name, placeholder: 'Library name', 'aria-describedby': msgsId(index, 'name'),
          oninput: (e) => {
            const wasAuto = lib._autoId || !lib.id;
            lib.name = e.target.value;
            if (wasAuto) {
              lib.id = uniqueId(slug(lib.name), lib);
              lib._autoId = true;
              const idInput = e.target.closest('.head').querySelector('input.id');
              if (idInput) idInput.value = lib.id;
            }
            const card = e.target.closest('.card');
            const title = card.querySelector('.card-title');
            if (title) { title.textContent = lib.name || 'Unnamed library'; title.title = lib.name; }
            card.setAttribute('aria-label', `Library ${index + 1}: ${lib.name || 'unnamed'}`);
            for (const btn of card.querySelectorAll('button[data-move]')) {
              btn.setAttribute('aria-label', `Move ${lib.name || 'this library'} ${btn.dataset.move}`);
            }
            validate();
          },
        })),
      el('div', { class: 'field' },
        el('label', { class: 'f', htmlFor: fieldId(index, 'id') }, 'Id'),
        el('input', {
          type: 'text', id: fieldId(index, 'id'), value: lib.id, class: 'id', size: 14, spellcheck: false, 'aria-describedby': msgsId(index, 'id'),
          oninput: (e) => { lib.id = e.target.value.trim(); lib._autoId = false; validate(); },
        })),
      el('div', { class: 'field' },
        el('label', { class: 'f', htmlFor: fieldId(index, 'color') }, 'Colour'),
        el('input', { type: 'color', id: fieldId(index, 'color'), value: safeColor, 'aria-describedby': msgsId(index, 'color'), onchange: (e) => { lib.color = e.target.value; render(); } })),
    ),
    nameMsgs, idMsgs, colorMsgs,
    sitesField(lib, index),
    lib.components?.length
      ? el('div', { class: 'components' },
        el('span', { class: 'txt' }, icon('pkg'),
          el('span', {}, el('b', {}, String(lib.components.length)),
            ` components from source${lib.builtAt ? `, built ${lib.builtAt.slice(0, 10)}` : ''}. They match by selector, and by class name in dev builds.`)),
        el('button', {
          class: 'ghost',
          onclick: () => { if (confirm(`Drop the ${lib.components.length} components of ${lib.name}? Its rules stay.`)) { delete lib.components; delete lib.builtAt; render(); } },
        }, icon('x'), 'Drop list'))
      : null,
    messagesFor(index, 'components'),
    el('div', { class: 'grid' },
      rulesField(lib, index, 'match', 'Match', 'acme-*\n[acmeTooltip]\n.AcmeBtn*\nclass:Acme*\ntoken:--acme-'),
      rulesField(lib, index, 'exclude', 'Exclude', '# optional\n.legacy-shell *'),
    ),
  );
}

function render() {
  const libs = $('libs');
  validate();
  libs.replaceChildren(...draft.libraries.map(card));
  if (!draft.libraries.length) {
    libs.append(el('div', { class: 'empty' },
      el('span', { class: 'logo', 'aria-hidden': 'true' }, icon('layers')),
      el('div', {},
        el('h2', {}, 'No libraries yet'),
        el('p', {}, 'Import a pack someone shared with you (a .json file), or add a library and type the rules that recognise its components, such as ',
          el('code', {}, 'acme-*'), ' or ', el('code', {}, '.MuiButton*'), '.'),
        el('p', {}, 'To generate a pack from Angular source code, see ', el('code', {}, 'scripts/build-pack.mjs'), ' in the Component Lens repository.'),
        PRESETS.length ? el('p', {}, 'Or start from a preset:') : '',
        PRESETS.length ? el('div', { class: 'chips' },
          ...POPULAR.map((id) => PRESETS.find((p) => p.libraries[0].id === id)).filter(Boolean)
            .map((p) => el('button', { onclick: () => choosePreset(p) }, el('span', { class: 'dot', style: `--c:${p.libraries[0].color}` }), p.name)),
          el('button', { class: 'ghost', onclick: openPresets }, `All ${PRESETS.length} presets…`)) : '',
      ),
    ));
  }
  $('customOn').checked = draft.custom.enabled;
  $('customColor').value = draft.custom.color;
}

// Storage keeps only the validated shape (no UI-only keys such as _autoId).
function cleaned() {
  return RULES.validateConfig(draft).config;
}

async function save() {
  const { config, errors } = RULES.validateConfig(draft);
  if (errors.length) return validate();
  try {
    await chrome.storage.local.set({ [CONFIG_KEY]: config });
  } catch (err) {
    status(`Could not save: ${err.message}`, 'err');
    return;
  }
  const message = 'Saved. Open inspected tabs update straight away.';
  saved = clone(config);
  draft = clone(config);
  changedElsewhere = false;
  render();
  status(message, 'ok');
}

// ---------- import ----------
let pending = null;
function previewImport(text) {
  const box = $('importPreview');
  box.replaceChildren();
  pending = null;
  $('importApply').disabled = true;
  if (!text.trim()) return;
  let parsed;
  try { parsed = JSON.parse(text); } catch (err) { box.append(el('p', { class: 'msgs' }, el('span', { class: 'err' }, icon('error'), el('span', {}, `Not valid JSON: ${err.message}`)))); return; }
  // A library the file gives no colour keeps the one it has here, or gets a
  // palette colour none of the libraries here use.
  const knownColors = Object.fromEntries(draft.libraries.map((l) => [l.id, l.color]));
  const { config, pack, errors, warnings } = RULES.validateConfig(parsed, { knownColors });
  // Libraries remember which pack they came from, shown as a badge on the card.
  if (pack) config.libraries.forEach((l) => { l.pack = l.pack || pack; });
  const list = el('ul', { class: 'msgs' });
  errors.forEach((m) => list.append(el('li', { class: 'err' }, icon('error'), `${m.lib ? `${m.lib}: ` : ''}${m.field ? `${m.field} ` : ''}${m.line !== undefined ? `line ${m.line + 1}: ` : ''}${m.message}`)));
  warnings.forEach((m) => list.append(el('li', { class: 'warn' }, icon('warn'), `${m.lib}: ${m.message}`)));
  if (errors.length) { box.append(el('p', {}, 'Fix these in the file, then try again:'), list); return; }
  const existing = new Set(draft.libraries.map((l) => l.id));
  const changes = el('ul', {}, ...config.libraries.map((l) => el('li', {},
    `${existing.has(l.id) ? 'Replace' : 'Add'} ${l.name} (${l.id})${l.components?.length ? ` with ${l.components.length} components` : ''}`)));
  box.append(el('p', {}, pack ? `Pack "${pack}" will:` : 'This will:'), changes, list);
  // Only the Custom keys the file actually sets are applied.
  const customIn = parsed && typeof parsed === 'object' && parsed.custom && typeof parsed.custom === 'object' ? parsed.custom : null;
  const customKeys = customIn ? ['enabled', 'color'].filter((k) => k in customIn) : [];
  // Mention Custom only when the import would actually change it.
  const customChanged = customKeys.filter((k) => config.custom[k] !== draft.custom[k]);
  if (customChanged.length) changes.append(el('li', {}, `Change Custom: ${customChanged.map((k) => `${k} → ${config.custom[k]}`).join(', ')}`));
  pending = { config, customKeys };
  $('importApply').disabled = false;
}

function applyImport() {
  if (!pending) return;
  for (const lib of pending.config.libraries) {
    const at = draft.libraries.findIndex((l) => l.id === lib.id);
    if (at >= 0) draft.libraries[at] = lib;
    else draft.libraries.push(lib);
  }
  for (const k of pending.customKeys) draft.custom[k] = pending.config.custom[k];
  $('importDialog').close();
  render();
  status('Imported. Review, then Save.', 'dirty');
}

function openImport(text = '') {
  $('importText').value = text;
  previewImport(text);
  $('importDialog').showModal();
}

// ---------- presets ----------
// Built-in one-library packs from presets.js, applied through the import preview.
const PRESETS = globalThis.__CL_PRESETS__ || [];
const PRESET_GROUPS = globalThis.__CL_PRESET_GROUPS__ || [];
// Offered straight away on an empty list; the rest are one click further.
const POPULAR = ['mui', 'antd', 'angular-material', 'vuetify', 'bootstrap', 'shoelace', 'element-plus', 'primeng'];

function choosePreset(preset) {
  $('presetDialog').close();
  openImport(JSON.stringify({ name: 'Preset', libraries: preset.libraries }, null, 2));
}

function presetRow(p, have) {
    const l = p.libraries[0];
    const host = (() => { try { return new URL(p.site).host; } catch { return ''; } })();
    return el('li', {},
      el('span', { class: 'dot', style: `--c:${l.color}`, 'aria-hidden': 'true' }),
      el('div', { class: 'meta' },
        el('b', {}, p.name),
        el('span', {}, ...l.match.slice(0, 4).flatMap((r, i) => [i ? ' ' : '', el('code', {}, r)]), l.match.length > 4 ? ` +${l.match.length - 4} more` : ''),
        host ? el('span', {}, `Checked on ${host}`) : ''),
      el('button', { onclick: () => choosePreset(p), 'aria-label': `${have.has(l.id) ? 'Replace' : 'Add'} ${p.name}` }, have.has(l.id) ? 'Replace' : 'Add'));
}

// Grouped by framework; the filter matches a name, a group or a rule.
function renderPresets() {
  const have = new Set(draft.libraries.map((l) => l.id));
  const q = $('presetFilter').value.trim().toLowerCase();
  const hit = (p) => !q || [p.name, p.group, ...p.libraries[0].match].some((t) => t.toLowerCase().includes(q));
  const items = [];
  for (const group of [...PRESET_GROUPS, ...new Set(PRESETS.map((p) => p.group).filter((g) => !PRESET_GROUPS.includes(g)))]) {
    const list = PRESETS.filter((p) => p.group === group && hit(p));
    if (!list.length) continue;
    items.push(el('li', { class: 'group', role: 'presentation' }, `${group} · ${list.length}`), ...list.map((p) => presetRow(p, have)));
  }
  $('presetList').replaceChildren(...(items.length ? items : [el('li', { class: 'none' }, 'No preset matches.')]));
}

function openPresets() {
  $('presetFilter').value = '';
  renderPresets();
  $('presetDialog').showModal();
  $('presetFilter').focus();
}

// ---------- wire up ----------
$('add').addEventListener('click', () => {
  const color = RULES.pickColor(draft.libraries.map((l) => l.color));
  draft.libraries.push({ id: uniqueId('new-library'), name: 'New library', color, enabled: true, match: [], exclude: [], _autoId: true });
  render();
  document.querySelector('.card:last-of-type input[type=text]')?.select();
});

$('export').addEventListener('click', () => {
  if (result.errors.length) return;
  const blob = new Blob([JSON.stringify(cleaned(), null, 2) + '\n'], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'component-lens-libraries.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) openImport(await file.text());
});
$('paste').addEventListener('click', () => openImport());
$('presets').addEventListener('click', openPresets);
$('presetFilter').addEventListener('input', renderPresets);
$('presetClose').addEventListener('click', () => $('presetDialog').close());
$('importText').addEventListener('input', (e) => previewImport(e.target.value));
$('importCancel').addEventListener('click', () => $('importDialog').close());
$('importApply').addEventListener('click', applyImport);

$('customOn').addEventListener('change', (e) => { draft.custom.enabled = e.target.checked; validate(); });
$('customColor').addEventListener('input', (e) => { draft.custom.color = e.target.value; validate(); });
$('save').addEventListener('click', save);
$('revert').addEventListener('click', () => { draft = clone(saved); changedElsewhere = false; render(); });

// The popup (Add on a suggested preset) or another options tab can save too.
// Without unsaved edits, show the new list; with them, keep the edits and say
// so, so a later Save can't silently drop what the other tab added.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[CONFIG_KEY] || !saved) return;
  const incoming = RULES.validateConfig(changes[CONFIG_KEY].newValue || RULES.DEFAULT_CONFIG).config;
  if (JSON.stringify(incoming) === JSON.stringify(saved)) return; // this page's own save
  const editing = dirty();
  saved = incoming;
  if (editing) { changedElsewhere = true; validate(); return; }
  draft = clone(incoming);
  render();
  status('Updated from another tab', 'ok');
});
addEventListener('beforeunload', (e) => { if (dirty()) e.preventDefault(); });

saved = RULES.validateConfig((await readConfig()) || RULES.DEFAULT_CONFIG).config;
draft = clone(saved);
render();
