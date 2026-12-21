# Component Lens extension: overrides to MASTER.md

These rules override `../MASTER.md` for every surface of the extension: the
toolbar popup, the in-page overlay (hover card, boxes, outlines, page map) and
the options page. Where this file is silent, MASTER.md applies.

## Why overrides

The extension runs inside other people's pages, promises no network requests
(PRIVACY.md), and lets users pick each library's colour. MASTER.md assumes a
website, so a few of its rules don't fit.

## Theme

Dark only, as MASTER.md recommends for developer tools. Use these tokens, named
with a `--cl-` prefix so they never clash with a host page:

| Token | Value | Use |
|---|---|---|
| `--cl-bg` | `#0F172A` | Page and panel background |
| `--cl-surface` | `#1B2336` | Cards, rows, inputs |
| `--cl-surface-2` | `#272F42` | Hover, selected, chips, code |
| `--cl-border` | `#334155` | Hairlines between areas |
| `--cl-border-strong` | `#475569` | Input and button borders |
| `--cl-fg` | `#F8FAFC` | Primary text |
| `--cl-fg-muted` | `#94A3B8` | Secondary text (≥ 4.5:1 on `--cl-bg` and `--cl-surface`) |
| `--cl-accent` | `#22C55E` | Primary action, active toggle, success |
| `--cl-on-accent` | `#0F172A` | Text on accent |
| `--cl-warn` | `#FBBF24` | Ambiguity ⚠, pinned state |
| `--cl-danger` | `#F87171` | Errors and Delete text (≥ 4.5:1 on dark; MASTER's `#EF4444` is too dim for small text) |
| `--cl-ring` | `#F8FAFC` | Focus ring |

## Type

No web fonts: loading Google Fonts would break the privacy promise and stall on
offline or locked-down pages. Use the system stacks, which pick up the MASTER
fonts when they are installed:

- Mono (headings, selectors, ids, counts, rule text):
  `"JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace`
- Sans (body, labels, buttons):
  `"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`

Sizes: 12px minimum for any text, 13px for body in the overlay and popup, 14px
on the options page. Line height 1.45 to 1.5. Use `font-variant-numeric:
tabular-nums` for counts.

## Density and shape

Dense, like DevTools: spacing steps 4 / 8 / 12 / 16 / 24px. Radius 6px for
controls and rows, 10px for cards and panels. Borders, not shadows, separate
areas; one soft shadow (`0 12px 32px rgba(0,0,0,.45)`) only on floating
surfaces (hover card, page map, dialogs).

## Library colours

Library colours are user data and must stay exactly as chosen. Show them as a
dot, a 3px left rule or a pill with an outline, never as a large fill behind
text. When a library colour is a background for text (outline labels), pick
black or white text by contrast, not always white.

## Interaction

- Every control is a real `<button>`, `<a>`, `<input>` or `<label>`; clickable
  rows get `cursor: pointer`, `role="button"` and `tabindex="0"` with Enter and
  Space handled.
- Focus: `:focus-visible { outline: 2px solid var(--cl-ring); outline-offset: 2px; }`.
  Never remove outlines without this replacement.
- Hover and active states change background or border colour only; no
  translate or scale on hover (it shifts content under the cursor).
- Transitions 120 to 180ms on colour and opacity only. Wrap all motion in
  `@media (prefers-reduced-motion: reduce)` to turn it off.
- Icons are inline SVG (Lucide style, 1.5px stroke, 16px), with
  `aria-hidden="true"` when a text label is present and an `aria-label` on
  icon-only buttons. No emoji as icons; ⚠ stays as text only next to words.
- Hit areas at least 28px tall in the overlay and popup (pointer UI), 32px on
  the options page.

## Pre-delivery checklist

- [ ] Text contrast ≥ 4.5:1 everywhere, including muted text and placeholders
- [ ] Visible focus on every control; tab order follows reading order
- [ ] No emoji icons; SVG icons labelled
- [ ] `prefers-reduced-motion` respected
- [ ] No network requests, no web fonts
- [ ] Library colours unchanged and never the only signal (names shown too)
- [ ] Popup fits 340px wide; options page works from 375px to 1440px
