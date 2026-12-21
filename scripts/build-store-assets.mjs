#!/usr/bin/env node
// Renders the Chrome Web Store images into docs/store-assets/ with headless
// Chrome: 1280x800 screenshots of the real extension UI over a sample app, and the
// 440x280 small promo tile. Starts its own copy of scripts/serve.mjs.
//
//   npm run store-assets            (CHROME=/path/to/chrome to override)

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'docs/store-assets');
mkdirSync(out, { recursive: true });

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => existsSync(p));
if (!CHROME) {
  console.error('Chrome not found. Set CHROME=/path/to/chrome.');
  process.exit(1);
}

const PORT = 8799;
const base = `http://127.0.0.1:${PORT}`;
const SHOTS = [
  { file: 'screenshot-1-hover.png', url: '/docs/store-assets/src/demo-app.html?demo=outline,pin', size: [1280, 800] },
  { file: 'screenshot-2-page-map.png', url: '/docs/store-assets/src/demo-app.html?demo=map', size: [1280, 800] },
  { file: 'screenshot-3-libraries.png', url: '/test/options.html?seed', size: [1280, 800] },
  { file: 'screenshot-4-popup.png', url: '/docs/store-assets/src/popup.html', size: [1280, 800] },
  { file: 'promo-small.png', url: '/docs/store-assets/src/promo-small.html', size: [440, 280] },
];

const server = spawn(process.execPath, [resolve(root, 'scripts/serve.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 400));

try {
  for (const { file, url, size } of SHOTS) {
    const res = spawnSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
      '--force-device-scale-factor=1', '--force-prefers-reduced-motion', `--window-size=${size.join(',')}`,
      '--virtual-time-budget=4000', `--screenshot=${resolve(out, file)}`, base + url,
    ], { stdio: 'ignore', timeout: 60000 });
    if (res.status !== 0) throw new Error(`Chrome failed on ${url}`);
    console.log(`docs/store-assets/${file}`);
  }
} finally {
  server.kill();
}
