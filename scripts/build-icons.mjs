#!/usr/bin/env node
// Draws the extension icon (a magnifying lens over three coloured blocks) as
// PNGs at 16, 32, 48 and 128 px into extension/icons/. No dependencies: the
// shapes are rasterised with 4x4 supersampling and written with node:zlib.
//
//   node scripts/build-icons.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../extension/icons');
mkdirSync(outDir, { recursive: true });

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INK = hex('#1f2937');
const BLOCKS = [hex('#2563eb'), hex('#0d9488'), hex('#ea580c')];

const HALO = [255, 255, 255];

// Shape tests in a 0..1 unit square; earlier tests win. The artwork spans
// about 0.03..0.99 of that square, halo included. A thin white halo around the dark ink keeps
// the lens readable on dark toolbars and the store's dark theme.
function colourAt(x, y) {
  const cx = 0.42, cy = 0.42, r = 0.3, ring = 0.075, halo = 0.035;
  const d = Math.hypot(x - cx, y - cy);
  // Handle: a thick segment from the ring towards the bottom-right corner.
  const t = Math.max(0, Math.min(1, ((x - 0.63) * 0.25 + (y - 0.63) * 0.25) / (0.25 * 0.25 * 2)));
  const hx = 0.63 + 0.25 * t, hy = 0.63 + 0.25 * t;
  if (Math.hypot(x - hx, y - hy) < 0.085) return INK;
  if (d > r - ring / 2 && d < r + ring / 2) return INK;
  if (d < r - ring / 2) {
    // Three blocks seen through the glass.
    const row = [0.26, 0.42, 0.58];
    for (let i = 0; i < 3; i++) {
      if (y > row[i] - 0.055 && y < row[i] + 0.055 && x > 0.22 && x < 0.62 - i * 0.07) return BLOCKS[i];
    }
    return [255, 255, 255];
  }
  if (Math.hypot(x - hx, y - hy) < 0.085 + halo) return HALO;
  if (d < r + ring / 2 + halo) return HALO;
  return null;
}

// The store icon (128px) needs 96px of artwork inside 16px of transparent
// padding on each side. Toolbar sizes use the whole square to stay legible.
const PADDING = { 128: 16 / 128 };
const ART = [0.03, 0.99]; // bounds of the artwork, halo included, in unit space

function sample(x, y, size) {
  const pad = PADDING[size] || 0;
  const u = (x - pad) / (1 - 2 * pad);
  const v = (y - pad) / (1 - 2 * pad);
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const span = ART[1] - ART[0];
  return colourAt(ART[0] + u * span, ART[0] + v * span);
}

function png(size) {
  const S = 4;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0; // filter: none
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = sample((px + (sx + 0.5) / S) / size, (py + (sy + 0.5) / S) / size, size);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
        }
      }
      const o = py * (size * 4 + 1) + 1 + px * 4;
      raw[o] = a ? r / a : 0;
      raw[o + 1] = a ? g / a : 0;
      raw[o + 2] = a ? b / a : 0;
      raw[o + 3] = (a / (S * S)) * 255;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

for (const size of [16, 32, 48, 128]) writeFileSync(resolve(outDir, `icon-${size}.png`), png(size));
console.log('extension/icons: icon-16, icon-32, icon-48, icon-128');
