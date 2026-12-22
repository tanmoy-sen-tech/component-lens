# Promo video

A one-minute, 1920×1080 promo with a voice-over, for Component Lens, made with
[Remotion](https://www.remotion.dev/). Every UI frame in it is a capture of the
real extension running on the sample app in
`docs/store-assets/src/demo-app.html`, so the video stays true to what ships.

```
Intro → "Which library built this?" → hover card → outlines → page map
      → toolbar popup → options and packs → call to action
```

## Render

Run under Node 24, from this folder:

```bash
npm install
npm run render
```

That writes `out/component-lens-promo.mp4` (H.264 with AAC audio, about 9 MB). The first run
downloads Remotion's headless Chrome. Other commands:

| Command | What it does |
|---|---|
| `npm run studio` | Opens Remotion Studio to preview and scrub the timeline |
| `npm run still -- --frame=300` | Renders one frame to `out/still.png` |
| `npm run voice` | Regenerates the voice-over clips in `public/vo/` (`npm run voice -- <id>` for one) |
| `npm run capture` | Re-captures the UI images in `public/` (needs Google Chrome) |
| `npm run typecheck` | Type-checks the scenes |

Run `npm run capture` after changing the extension's UI, the sample app or the
example pack, then render again.

## How it is built

- `scripts/capture.mjs` screenshots the sample app with headless Chrome at 2x:
  clean, with the hover card pinned, and with the page map open, plus the toolbar
  popup, the options page and the Presets dialog (as opened, then filtered to
  Vue). It also records every outline box the extension
  draws (position, label, colour) in `public/outlines.json`.
- `src/scenes/` animates those captures: the cursor, hover box, camera zooms and
  outline boxes are drawn in React on top of the screenshots, using the same
  styles as `extension/content.js`.
- `scripts/voice.mjs` holds the narration, one line per beat, and voices it with
  [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (`kokoro-js`, voice
  `af_heart`), offline on the CPU. It writes one WAV per beat to `public/vo/`
  and each clip's length to `src/data/vo.json`. The first run downloads the
  model (about 90 MB). Where Kokoro mispronounces a word, the line has a `say`
  spelling it reads instead (JSON is read as "Jason").
- `src/voice.tsx` times the scenes to the narration: each beat lasts at least
  its animation and long enough for its clip, so editing a line and running
  `npm run voice` re-times the video on the next render.
- `src/Promo.tsx` lays the scenes out on one timeline; scenes cross-fade over 15
  frames, and captions stay out of the overlaps.

Colours and fonts follow `design-system/component-lens/pages/extension.md`. The
video uses system fonts only, so it looks slightly different on machines without
SF Mono or JetBrains Mono.

## Using it in the Chrome Web Store

The store takes a YouTube link, not a file: upload the MP4 to YouTube (public or
unlisted) and paste the URL into **Store listing → Global promo video**. The end
card says "Free on the Chrome Web Store", so publish the video once the listing
is live.

Kokoro and `kokoro-js` are Apache-2.0. Remotion is free for individuals and small teams; larger companies need a
company licence. See [remotion.dev/license](https://www.remotion.dev/license).
