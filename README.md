# Component Lens

A Chrome extension (Manifest V3) that tells you which component library any
element on a page comes from, with an optional **page map** of everything on
the page. You describe your libraries once, by typing selector rules or by
importing a **pack**, and Component Lens labels every element it finds.

Nothing about any organisation ships in the extension. Your libraries live in
your browser, and packs are plain JSON files you build and share yourself.

**New here?** [Features and use cases](docs/features-and-use-cases.md) walks
through every feature and the ways teams use it, from measuring a design-system
migration to triaging UI bugs.

## Install

From the Chrome Web Store, or from source:

1. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**
   and pick the `extension` folder of this repo.
2. Open the popup on a page. If the page matches one of the built-in presets,
   **Suggested for this page** offers it: click **Add**. Otherwise open
   **Edit libraries…** and import a pack, pick a preset or add a library.

## Use

| Feature        | How                                       | What you get                                                                           |
| -------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| Hover inspect  | Toolbar popup, or `Alt+Shift+I`           | Library, name, selector, source file, the rule that matched, parent chain, live inputs |
| Pin            | Click while inspecting; `Esc` to release  | Card stays put; the element is `$lens` in the DevTools console                         |
| Outline all    | Toolbar popup, or **Outlines** in the map | Every component boxed and labelled in its library colour                               |
| Page map       | Toolbar popup, or `Alt+Shift+M`           | Counts per library, inventory, component tree, page info, JSON copy                    |
| Suggestions    | Toolbar popup                             | Presets that match the page you're on, with element counts; **Add** saves one          |
| Edit libraries | Popup → **Edit libraries…**               | Add, reorder, enable, import and export libraries                                      |

Nothing runs on a page until you click the toolbar button or press a shortcut
there (`activeTab`). Nothing leaves your machine: see [PRIVACY.md](PRIVACY.md).

## Libraries

A library is a name, a colour and a list of **Match** rules, one per line, with
optional **Exclude** rules. Saving updates any inspected tab straight away.

| Rule                                              | Matches                                                                   | Strength |
| ------------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| `class:AcmeCard` · `class:Acme*`                  | Angular dev-mode class name, or a React component name                    | 3        |
| `acme-card` · `button[acme-btn]` · `.shell > nav` | any CSS selector                                                          | 2        |
| `acme-*`                                          | tag name starts with `acme-`                                              | 1        |
| `[data-acme-*]`                                   | an attribute name starts with `data-acme-` (a directive)                  | 1        |
| `.MuiButton*`                                     | a class token starts with `MuiButton` (name: the token up to `-` or `__`) | 1        |
| `token:--acme-`                                   | counts `--acme-*` custom properties on Page info; never classifies        | n/a      |

A library imported from a pack can also carry a **component list**: every
selector and class name read from its source. Those match at strength 2 by
selector, and at 3 by class name in dev builds.

Lines starting with `#` are comments. A CSS line starting with `[` (a bare
attribute selector) counts as a directive.

**Who wins** when several libraries match one element:

1. the strongest rule (3, then 2, then 1);
2. then a component beats a directive, so `<button nv-button acmeTooltip>`
   stays Nova UI and lists Acme under Directives;
3. then the library higher in the list.

**Exclude** uses the same syntax (no `token:`) and removes that library for
matching elements. Use it when two libraries ship the same tag: the example
pack excludes Nova UI inside `lg-page-header`, where Legacy Kit renders its own
`nv-tabs`. An element two libraries claim equally is flagged ⚠ on the card and
in the map.

**Only on** limits a library to some sites, one per entry, separated by spaces
or commas: `acme.com`, `*.acme.com` (the domain and its subdomains) or
`localhost:4200` (one port; a site without a port covers every port). Leave it
empty and the library applies everywhere. Use it for rules built on plain class
words, or for two libraries that share a prefix, so neither labels the other's
sites.

Anything no library claims but that is still an Angular host (a hyphenated tag
or a `_nghost-*` attribute) shows as **Custom**; switch that off on the options
page.

## Presets

**Presets** on the options page adds ready-made rules for 50 popular
libraries in one click, grouped by framework and searchable by name or rule.
Each preset was checked on that library's own live site (listed in
`extension/presets.js`), and each goes through the same import preview as a pack.

| Group | Presets |
|---|---|
| React | Ant Design, Blueprint, Chakra UI, Fluent UI React v9, Headless UI, HeroUI (NextUI), Mantine, MUI, PrimeReact, Radix Themes |
| Angular | Angular Material, Kendo UI for Angular, Nebular, NG-ZORRO (Ant Design for Angular), PrimeNG, Taiga UI |
| Vue | Ant Design Vue, Element Plus, Naive UI, PrimeVue, Quasar, Vuetify |
| Web components | Esri Calcite, Fluent UI Web Components, Ionic, SAP UI5 Web Components, Shoelace, Spectrum Web Components, Vaadin, Web Awesome |
| CSS frameworks | Bootstrap, Bulma, daisyUI, Foundation, Semantic UI / Fomantic UI, UIkit |
| Design systems | Atlassian Design System, Carbon, Clarity Design (VMware), GitHub Primer React, GOV.UK Frontend, PatternFly, Salesforce Lightning Design System, U.S. Web Design System (USWDS) |
| CMS and sites | AEM Core Components, Divi, Drupal, Elementor, Webflow, WordPress blocks (Gutenberg) |

When you open the popup, Component Lens also runs every preset you haven't
added over the page and suggests up to three that match, using the framework
the page runs (React, Vue or Angular) to tell apart presets that share class
names, such as Ant Design and Ant Design Vue. Presets built on plain class words
(Bootstrap, Bulma, daisyUI, Foundation, Semantic UI) are only
suggested when the page also carries a mark only that framework leaves.
Elements your own libraries already name don't count. Nothing is added until you
click **Add**. A plain-class-word preset added this way is limited to that site;
on another site where it matches, the popup offers **Also use here**, which adds
that site to its **Only on** list.

Tailwind CSS has no preset: its classes are utilities, not components. Pages
that render components inside iframes or shadow roots are only partly
scanned.

## Packs

A pack is one JSON file with one or more libraries, their rules and, if built
from source, their component lists. Teams build a pack once and share the file
however they like: a repo, a wiki, a chat message. Component Lens doesn't care
where it comes from.

**Import pack** or **Paste JSON** on the options page shows what will be added
or replaced before anything changes. **Export** writes your current libraries
as a pack. Imports are validated data only: slug ids, at most 30 libraries,
200 rule lines of up to 300 characters each and 5,000 components per library.
`color` is optional: a library without a hex colour keeps the one it already
has here, or gets one no other library uses, which you can change on its card.
Libraries are stored in `chrome.storage.local`.

### Framework support

Every framework works with Match rules. Two extras depend on the framework:
the pack builder below, and component names read from the page.

| Framework | Match rules | Pack builder (`npm run pack`) | Component names on the page |
| --- | --- | --- | --- |
| Angular | Yes | Yes, from `@Component` and `@Directive` | Dev builds |
| React | Yes, plus `class:` rules | No: write Match rules instead | Every name in dev builds; production only with `displayName` |
| Web Components, Lit, Stencil | Yes, with tag prefixes like `sl-*` | No | No |
| Vue, Svelte, others | Yes | No | No |

For a framework the builder doesn't read, write the pack by hand: the same
JSON with `id`, `name` and `match` for each library, and no `components`.
Shadow DOM and iframes are not scanned for any framework.

### Building a pack from Angular source

`npm run pack` is a Node script in this repository. It is **not** part of the
extension you install from the Chrome Web Store, and the extension never runs
it: you run it once on your machine, then import the file it writes. Run it
again whenever the library adds or renames components.

It reads every `@Component` and `@Directive` in a library's source and writes a
pack with each one's selector, class name and file. The extension then names
those components exactly, instead of guessing from a tag prefix.

**You need:**

- [Git](https://git-scm.com/) and [Node.js 24](https://nodejs.org/) or newer.
- The component library's Angular source on your machine. The built app or the
  published npm package is not enough.

**1. Get this repository.**

```bash
git clone https://github.com/tanmoy-sen-tech/component-lens.git
cd component-lens
```

No `npm install` is needed: the script has no dependencies.

**2. Write a config.** Create `packs/acme/pack.config.json`, with your own names
in place of `acme`:

```json
{
  "name": "Acme",
  "libraries": [
    {
      "id": "acme",
      "name": "Acme UI",
      "color": "#2563eb",
      "match": ["acme-*", "token:--acme-"],
      "exclude": [],
      "source": {
        "root": "../../../acme-ui",
        "dirs": ["projects/acme/src/lib"],
        "skipFiles": ["demo"],
        "skipTags": ["app-"]
      }
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `name` | Pack name. Shown as a badge on each library and used for the file name |
| `id` | Lowercase letters, digits and dashes. Re-importing a pack replaces the library with the same id |
| `name` (library) | What the extension shows for this library |
| `color` | Optional hex colour. Left out, the extension picks an unused one |
| `match`, `exclude` | Rules, as on the options page. They still catch what the component list misses |
| `source.root` | The library's repository, relative to this config file |
| `source.dirs` | Folders under `root` to read. Every `.ts` file in them is read, except tests and stories |
| `source.skipFiles` | Skip files whose path contains any of these, e.g. `demo` |
| `source.skipTags` | Skip components whose tag starts with any of these, e.g. a demo app's `app-` |

Leave `source` out for a rules-only library. Add more libraries to the array
for one pack with several.

**3. Build the pack.**

```bash
npm run pack -- packs/acme/pack.config.json
```

It writes `packs/acme/acme.pack.json` and prints how many components each
library has. Add `--out <file>` to write elsewhere. If two libraries claim the
same tag it prints them, so you can decide with list order or an Exclude line.

**4. Import it.** In Component Lens, open **Options** → **Import pack** and pick
the file. The preview lists what will be added or replaced; apply it, then
**Save**. Share the same file with your team so they can import it too.

`packs/` is gitignored except `packs/example/`, so your own configs stay out of
commits. To try it first, `npm run pack:example` builds the example pack from
the small demo library in `packs/example/src`.

## Limits

- `class:` rules, component-list class names and the card's inputs need an
  Angular **dev build** (`ng.getComponent`). Production builds fall back to
  selectors.
- React component names and props come from React's fiber on each element.
  Dev builds name every component; production builds minify names, so only
  components with an explicit `displayName` (Radix, shadcn/ui and many UI
  kits) are named there.
- In production, a directive bound only as a property (`[myTooltip]="x"`)
  leaves no attribute in the DOM, so selector rules can't see it.
- Vue, Svelte and other frameworks work with selector, prefix and class-token
  rules, but there's no name or props detection for them yet.
- The pack builder reads Angular source only. Other frameworks' packs are
  written by hand (see [Framework support](#framework-support)).
- Shadow DOM and iframes are not scanned. Token counts read same-origin
  stylesheets only.

## Tests

`npm run check` parses every script, validates the manifest against the
store's limits, confirms every referenced file exists, rejects network or
remote code in `extension/`, and builds the example pack. GitHub runs it on
every push and pull request.

For the UI, run `npm run fixture`, then open:

- <http://127.0.0.1:8765/test/fixture.html>: Nova UI, Legacy Kit and custom
  markup with a mock `ng` API, classified by the example pack. Add `?acme` to
  put an Acme UI library first and check rule strength, exclude and directive
  handling. The expected results are in a comment at the top of the file.
- <http://127.0.0.1:8765/test/options.html>: the options page with an in-memory
  `chrome.storage`. Add `?quota` to make saving fail.
- <http://127.0.0.1:8765/test/popup.html>: the toolbar popup with stubbed
  Chrome APIs and the example pack. Add `?blocked` for a page Chrome won't let
  it inspect, `?empty` to start with no libraries and add a sample suggestion,
  or `?limited` to start with Bootstrap limited to another site.

On the fixture, `lens({ cmd: 'set', feature: 'map', on: true })` drives the
extension from the console.

## Design

The UI follows a design system generated with the
[UI UX Pro Max](https://uupm.cc/#how-it-works) skill:
[design-system/component-lens/MASTER.md](design-system/component-lens/MASTER.md),
with extension-specific overrides in
[pages/extension.md](design-system/component-lens/pages/extension.md) (dark
theme, no web fonts, library colours untouched, visible focus, reduced motion).
Read the override file before changing any styles.

To use the skill itself, install it into `.claude/skills/ui-ux-pro-max/` (that
folder is gitignored) from
[its repository](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).

## Publishing

[docs/publishing.md](docs/publishing.md) walks through the whole Chrome Web
Store process: what the repo already covers, what needs your account, and the
dashboard values (in [docs/store-listing.md](docs/store-listing.md)).

Each version is uploaded to the store by hand: raise the version, then build
the ZIP and upload it on the item's **Package** tab in the Developer Dashboard.

```bash
npm run zip
```

That writes `dist/component-lens.zip` with only the `extension` folder: no
packs, tests or scripts. Pushing a `vX.Y.Z` tag also builds the ZIP and
attaches it to a GitHub release.

**Planned, not set up yet:** automatic store upload from that tag. The release
workflow already has the step, but it skips itself until the store API
secrets exist. [docs/releasing.md](docs/releasing.md) lists the setup. `npm run icons` redraws the icons and
`npm run store-assets` re-renders the screenshots and promo tile with headless
Chrome.

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
