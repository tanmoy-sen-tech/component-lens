#!/usr/bin/env node
// Captures the real extension UI for the promo video into promo/public/:
// frames of the sample app (clean, hover card pinned, page map open), the
// toolbar popup, the options page, and the outline boxes as JSON so the video can draw them in.
// Uses headless Chrome and the repo's own scripts/serve.mjs, like
// scripts/build-store-assets.mjs.
//
//   npm run capture            (CHROME=/path/to/chrome to override)

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const promo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(promo, '..');
const out = resolve(promo, 'public');

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => existsSync(p));
if (!CHROME) {
  console.error('Chrome not found. Set CHROME=/path/to/chrome.');
  process.exit(1);
}

const PORT = 8797;
const base = `http://127.0.0.1:${PORT}`;
const app = '/docs/store-assets/src/demo-app.html';
const SHOTS = [
  { file: 'app-clean.png', url: app, size: [1280, 800] },
  { file: 'app-hover.png', url: `${app}?demo=pin`, size: [1280, 800] },
  { file: 'app-map.png', url: `${app}?demo=map`, size: [1280, 800] },
  { file: 'popup.png', url: '/test/popup.html', size: [340, 420] },
  { file: 'options.png', url: '/test/options.html?seed', size: [1280, 800] },
  { file: 'presets.png', url: '/test/options.html?seed&presets', size: [1280, 800] },
  { file: 'presets-vue.png', url: '/test/options.html?seed&presets=vue', size: [1280, 800] },
];
const FLAGS = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  '--force-device-scale-factor=2', '--force-prefers-reduced-motion', '--virtual-time-budget=4000'];

const server = spawn(process.execPath, [resolve(root, 'scripts/serve.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 400));

try {
  for (const { file, url, size } of SHOTS) {
    const res = spawnSync(CHROME, [...FLAGS, `--window-size=${size.join(',')}`,
      `--screenshot=${resolve(out, file)}`, base + url], { stdio: 'ignore', timeout: 60000 });
    if (res.status !== 0) throw new Error(`Chrome failed on ${url}`);
    console.log(`promo/public/${file}`);
  }
  const dump = spawnSync(CHROME, [...FLAGS, '--window-size=1280,1000', '--dump-dom',
    `${base}/promo/capture/outlines.html`], { encoding: 'utf8', timeout: 60000 });
  const json = dump.stdout.match(/<pre id="out">([\s\S]*?)<\/pre>/)?.[1];
  if (!json) throw new Error('No outline data captured');
  const data = JSON.parse(json.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  writeFileSync(resolve(out, 'outlines.json'), JSON.stringify(data, null, 2) + '\n');
  console.log(`promo/public/outlines.json (${data.outlines.length} outlines)`);
  copyFileSync(resolve(root, 'extension/icons/icon-128.png'), resolve(out, 'icon-128.png'));
} finally {
  server.kill();
}
