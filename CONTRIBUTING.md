# Contributing to Component Lens

Thanks for helping. Bug reports, rule ideas and pull requests are all welcome.

## Getting set up

Component Lens is plain JavaScript, HTML and CSS: no framework, no bundler and
no runtime dependencies. You need Node 24 for the scripts and Chrome to run it.

```bash
npm run check
```

Load the `extension` folder as an unpacked extension in `chrome://extensions`
(Developer mode on), and reload it there after each change.

## Test pages

`npm run fixture` serves the repo on <http://127.0.0.1:8765>. Then open:

| Page | What it checks |
|---|---|
| `/test/fixture.html` (add `?acme`) | Classification, with the expected results in a comment at the top |
| `/test/options.html` (`?seed`, `?quota`) | The options page with in-memory storage |
| `/test/popup.html` (`?blocked`) | The toolbar popup with stubbed Chrome APIs |

## Where things live

| Path | What it is |
|---|---|
| `extension/rules.js` | The rule engine: validate, compile and match. The only code that knows the config format |
| `extension/content.js` | Hover card, outlines and page map, in a shadow root on the page |
| `extension/bridge.js` | Runs in the page to read Angular dev-mode names and inputs |
| `extension/options.*`, `extension/popup.*` | The options page and toolbar popup |
| `scripts/build-pack.mjs` | Builds a pack from Angular source |
| `design-system/` | Design tokens and rules; read `pages/extension.md` before changing styles |

## Ground rules

- **Privacy first.** No network requests, analytics, remote code or web fonts,
  and no new permissions without a strong reason. See [PRIVACY.md](PRIVACY.md).
- **Treat page and config data as untrusted.** Put user text into the DOM with
  `textContent` or the existing `esc()` helper, and validate colours and ids
  the way `rules.js` does.
- **Nothing organisation-specific** in the repo. Real teams' packs belong in
  `packs/` (gitignored) or their own repositories; only `packs/example` is shared.
- **Keep it dependency-free.** Ask in an issue before adding a package.
- **Accessibility.** Visible focus, labelled icon buttons, 4.5:1 text contrast
  and reduced-motion support, as in `design-system/component-lens/pages/extension.md`.

## Pull requests

1. Open an issue first for anything bigger than a small fix.
2. Keep each pull request to one change, and describe how you tested it.
3. Run `npm run check` and try the change on the test pages.
4. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit
   messages, for example `fix(options): keep focus after reordering`.
5. The maintainer reviews and approves every pull request before it merges
   into `main`. Workflows on pull requests from forks wait for approval too.

By contributing, you agree that your work is released under the [MIT License](LICENSE).
