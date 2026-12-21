#!/usr/bin/env node
// Quick checks for contributors and CI, with no dependencies:
// - every JS file parses;
// - manifest.json is valid and within Chrome Web Store limits, and its
//   version matches package.json (and RELEASE_TAG, when set);
// - every file the manifest and HTML pages reference exists;
// - the shipped extension makes no network requests and runs no remote code;
// - the example pack still builds from its source.

import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ext = join(root, 'extension');
const problems = [];
const fail = (msg) => problems.push(msg);

// 1. Syntax
for (const dir of ['extension', 'scripts']) {
  for (const name of readdirSync(join(root, dir))) {
    if (!/\.(m?js)$/.test(name)) continue;
    const res = spawnSync(process.execPath, ['--check', join(root, dir, name)], { encoding: 'utf8' });
    if (res.status !== 0) fail(`${dir}/${name} does not parse:\n${res.stderr}`);
  }
}

// 2. Manifest
const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
if (manifest.manifest_version !== 3) fail('manifest_version must be 3');
if (!manifest.name || manifest.name.length > 75) fail('name is required, at most 75 characters');
if (!manifest.description || manifest.description.length > 132) fail(`description must be 1-132 characters (is ${manifest.description?.length})`);
if (!/^\d+(\.\d+){0,3}$/.test(manifest.version || '')) fail('version must be 1-4 dot-separated integers');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.version !== manifest.version) fail(`package.json version ${pkg.version} differs from manifest version ${manifest.version}`);
// A release tag (vX.Y.Z) must match the manifest, or the store rejects or mislabels the upload.
const tag = process.env.RELEASE_TAG;
if (tag && tag !== `v${manifest.version}`) fail(`tag ${tag} does not match manifest version ${manifest.version}: bump extension/manifest.json and package.json first`);
if (manifest.host_permissions?.length || manifest.content_scripts?.length) fail('no host permissions or always-on content scripts: Component Lens runs on demand');

// 3. Referenced files exist
const refs = [
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
  manifest.action?.default_popup,
  manifest.options_ui?.page,
  manifest.background?.service_worker,
].filter(Boolean);
for (const html of ['popup.html', 'options.html']) {
  const text = readFileSync(join(ext, html), 'utf8');
  for (const m of text.matchAll(/(?:src|href)="([^"#:]+)"/g)) refs.push(m[1]);
}
for (const file of readdirSync(ext).filter((n) => n.endsWith('.js'))) {
  const text = readFileSync(join(ext, file), 'utf8');
  for (const m of text.matchAll(/files:\s*\[([^\]]+)\]/g)) refs.push(...m[1].match(/[\w.-]+\.js/g));
}
for (const ref of new Set(refs)) if (!existsSync(join(ext, ref))) fail(`missing file referenced by the extension: ${ref}`);

// 4. Privacy: no network, no remote or dynamic code
const BANNED = [
  [/\bfetch\s*\(/, 'fetch()'],
  [/XMLHttpRequest/, 'XMLHttpRequest'],
  [/new\s+WebSocket|EventSource|sendBeacon/, 'network API'],
  [/\beval\s*\(|new\s+Function\s*\(/, 'eval or new Function'],
  [/(src|href)\s*=\s*["']https?:/i, 'remote script, style or image'],
  [/@import\s+url|fonts\.googleapis/, 'remote stylesheet or web font'],
];
for (const file of readdirSync(ext).filter((n) => /\.(js|html)$/.test(n))) {
  const text = readFileSync(join(ext, file), 'utf8');
  for (const [re, what] of BANNED) if (re.test(text)) fail(`extension/${file} uses ${what}`);
}

// 5. The example pack builds
const out = mkdtempSync(join(tmpdir(), 'cl-check-'));
const build = spawnSync(process.execPath, [join(root, 'scripts/build-pack.mjs'), join(root, 'packs/example/pack.config.json'), '--out', join(out, 'pack.json')], { encoding: 'utf8' });
if (build.status !== 0) fail(`example pack failed to build:\n${build.stderr}`);
else {
  const pack = JSON.parse(readFileSync(join(out, 'pack.json'), 'utf8'));
  const counts = pack.libraries.map((l) => l.components?.length || 0);
  if (counts.some((n) => n === 0)) fail('example pack built with an empty component list');
}
rmSync(out, { recursive: true, force: true });

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log('✓ syntax, manifest, file references, privacy and example pack all OK');
