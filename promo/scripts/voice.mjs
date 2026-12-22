// Generates the voice-over with Kokoro (af_heart), one WAV per beat, into public/vo/,
// and writes src/data/vo.json with each clip's length so the scenes are timed to the narration.
// `say` is what Kokoro reads when it needs a phonetic spelling; `text` is the readable script.
// Regenerate one clip with `node scripts/voice.mjs <id>`.
import fs from 'node:fs';
import path from 'node:path';
import { KokoroTTS } from 'kokoro-js';

export const SCENES = [
  { id: 'intro', text: 'Component Lens shows which component library built each element on a page.' },
  {
    id: 'problem',
    text: "Big apps mix design systems, a legacy kit and one-off custom code, and the page alone won't tell you which is which.",
  },
  {
    id: 'hover',
    text: 'Point at an element to see its library, component class, source file and current inputs. Click to pin the card.',
  },
  { id: 'outlines', text: 'Turn on outlines and each library gets its own colour, so custom code is easy to spot.' },
  {
    id: 'map',
    text: 'The page map lists counts per library, coverage and a component tree, and you can copy it as JSON.',
    say: 'The page map lists counts per library, coverage, and a component tree, and you can copy it as Jason.',
  },
  {
    id: 'popup',
    text: 'It only runs after you switch it on from the toolbar. It needs no host permissions, and your data stays in your browser.',
  },
  {
    id: 'options',
    text: 'Add your own libraries with selectors or prefixes, or import a JSON pack built from your source.',
    say: 'Add your own libraries with selectors or prefixes, or import a Jason pack built from your source.',
  },
  {
    id: 'presets',
    text: 'Or start from one of 48 presets for React, Angular, Vue, web components and CSS frameworks, each checked on its own site.',
    say: 'Or start from one of forty-eight presets for React, Angular, Vue, web components and CSS frameworks, each checked on its own site.',
  },
  { id: 'outro', text: 'Component Lens is free on the Chrome Web Store and open source on GitHub.' },
];

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const outDir = path.join(root, 'public/vo');
const lengthsFile = path.join(root, 'src/data/vo.json');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.dirname(lengthsFile), { recursive: true });

const only = process.argv[2];
const lengths = fs.existsSync(lengthsFile) ? JSON.parse(fs.readFileSync(lengthsFile, 'utf8')) : {};
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (const s of SCENES) {
  if (only && s.id !== only) continue;
  const audio = await tts.generate(s.say ?? s.text, { voice: 'af_heart', speed: 1 });
  await audio.save(path.join(outDir, `${s.id}.wav`));
  lengths[s.id] = +(audio.audio.length / audio.sampling_rate).toFixed(2);
  console.log(`${s.id}: ${lengths[s.id]}s`);
}
const ordered = Object.fromEntries(SCENES.map((s) => [s.id, lengths[s.id]]));
fs.writeFileSync(lengthsFile, `${JSON.stringify(ordered, null, 2)}\n`);
console.log(`total: ${Object.values(ordered).reduce((a, b) => a + b, 0).toFixed(1)}s`);
