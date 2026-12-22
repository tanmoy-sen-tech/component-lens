#!/usr/bin/env node
// Builds a Component Lens pack: one JSON file that the options page imports.
// A pack config lists libraries with their Match and Exclude rules and,
// optionally, an Angular source folder to read component selectors from.
//
//   node scripts/build-pack.mjs <pack.config.json> [--out <file>]
//
// The pack is written next to the config as <name>.pack.json unless --out
// is given. Paths in "source.root" are relative to the config file.
//
// Config shape:
//   {
//     "name": "Acme",
//     "libraries": [{
//       "id": "acme", "name": "Acme UI", "color": "#2563eb",
//       "match": ["acme-*", "token:--acme-"], "exclude": [],
//       "source": { "root": "../../../acme-ui", "dirs": ["src/lib"],
//                   "skipFiles": ["demo"], "skipTags": ["app-"] }
//     }],
//     "custom": { "enabled": true, "color": "#ea580c" }
//   }

import { readFileSync, readdirSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';

function fail(message) {
  console.error(message);
  process.exit(1);
}

const argv = process.argv.slice(2);
const configPath = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
if (!configPath) fail('Usage: node scripts/build-pack.mjs <pack.config.json> [--out <file>]');
const outIndex = argv.indexOf('--out');
const configFile = resolve(configPath);
const configDir = dirname(configFile);

let config;
try {
  config = JSON.parse(readFileSync(configFile, 'utf8'));
} catch (err) {
  fail(`Cannot read ${configFile}: ${err.message}`);
}
if (!config || !Array.isArray(config.libraries)) fail('The config needs a "libraries" array.');
const packName = typeof config.name === 'string' && config.name.trim() ? config.name.trim() : 'pack';

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.claude', 'coverage', '.angular', 'storybook-static']);
const SKIP_FILE = /\.(spec|stories|test|e2e)\.ts$|playwright|test-|\.po\.ts$/;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) yield* walk(full);
    else if (name.endsWith('.ts') && !SKIP_FILE.test(name)) yield full;
  }
}

const DECORATOR = /@(Component|Directive)\(/g;
// Tolerates comments between the key and the string (eslint-disable lines).
const SELECTOR = /selector:\s*(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*(['`"])([\s\S]*?)\1/;

// "button[acme-button], a[acme-button]" -> [{ tag: 'button', attrs: ['acme-button'] }, ...]
function parseSelector(raw) {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !s.includes(':not(') && !/\s/.test(s))
    .map((s) => {
      const tag = (s.match(/^[a-zA-Z][\w-]*/) || [null])[0];
      const attrs = [...s.matchAll(/\[([^\]=]+)(?:=[^\]]*)?\]/g)].map((m) => m[1].trim().toLowerCase());
      return { tag: tag ? tag.toLowerCase() : null, attrs };
    })
    .filter((p) => p.tag || p.attrs.length);
}

function collect(source, id) {
  const root = resolve(configDir, source.root || '.');
  const dirs = Array.isArray(source.dirs) ? source.dirs : [source.dir || '.'];
  const skipFiles = Array.isArray(source.skipFiles) ? source.skipFiles : [];
  const skipTags = Array.isArray(source.skipTags) ? source.skipTags : [];
  const out = [];
  for (const sub of dirs) {
    const dir = join(root, sub);
    if (!existsSync(dir)) fail(`${id}: source not found at ${dir}`);
    for (const file of walk(dir)) {
      const rel = relative(root, file);
      if (skipFiles.some((s) => rel.includes(s))) continue;
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(DECORATOR)) {
        // The decorator's metadata runs from "@Component(" to the class it decorates.
        const rest = text.slice(m.index + m[0].length);
        // The class declaration itself, at the start of a line: a comment inside the
        // metadata ("adds a class that ...") must not be read as the class name.
        const cls = rest.match(/^[ \t]*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)/m);
        if (!cls) continue;
        const sel = rest.slice(0, cls.index).match(SELECTOR);
        if (!sel) continue; // abstract bases have no selector
        const parts = parseSelector(sel[2]).slice(0, 10);
        if (!parts.length) continue;
        if (parts.some((p) => p.tag && skipTags.some((t) => p.tag.startsWith(t)))) continue;
        out.push({
          kind: m[1].toLowerCase(),
          className: cls[1],
          selector: sel[2].replace(/\s+/g, ' ').trim(),
          parts,
          file: rel,
        });
      }
    }
  }
  return out;
}

const builtAt = new Date().toISOString();
const libraries = config.libraries.map((lib) => {
  const { source, ...rest } = lib;
  const out = { ...rest, match: rest.match || [], exclude: rest.exclude || [] };
  if (source) {
    out.components = collect(source, lib.id);
    out.builtAt = builtAt;
  }
  return out;
});

// Element selectors claimed by more than one library: the user decides the
// winner with list order or an Exclude line.
const owners = new Map();
for (const lib of libraries) {
  for (const e of lib.components || []) {
    for (const p of e.parts) {
      if (!p.tag || p.attrs.length) continue;
      if (!owners.has(p.tag)) owners.set(p.tag, new Set());
      owners.get(p.tag).add(lib.id);
    }
  }
}
const shared = [...owners].filter(([, set]) => set.size > 1);

const pack = { name: packName, version: 1, builtAt, libraries };
if (config.custom) pack.custom = config.custom;

const slug = packName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pack';
const outFile = outIndex >= 0 ? resolve(argv[outIndex + 1]) : join(configDir, `${slug}.pack.json`);
writeFileSync(outFile, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`${relative(process.cwd(), outFile)}: ${libraries.map((l) => `${l.id} ${l.components ? l.components.length : 0} components`).join(', ')}`);
if (shared.length) {
  console.log(`shared tags: ${shared.map(([tag, set]) => `${tag} (${[...set].join(', ')})`).join('; ')}`);
  console.log('Decide these with library order or an Exclude line on the options page.');
}
