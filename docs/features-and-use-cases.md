# Features and use cases

Every feature of Component Lens, what it shows, and when to
reach for it. For install steps and the rule syntax reference, see the
[README](../README.md).

- [Features](#features)
  - [Toolbar popup](#toolbar-popup)
  - [Hover inspect](#hover-inspect)
  - [Pin and $lens](#pin-and-lens)
  - [Outline all components](#outline-all-components)
  - [Page map](#page-map)
  - [Libraries (options page)](#libraries-options-page)
  - [Rules](#rules)
  - [Packs](#packs)
  - [Keyboard shortcuts](#keyboard-shortcuts)
  - [Dev builds and production builds](#dev-builds-and-production-builds)
- [Use cases](#use-cases)
- [Privacy and permissions](#privacy-and-permissions)

---

## Features

### Toolbar popup

Click the extension's toolbar icon to open it.

| Control                | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| Hover inspect          | Turns the hover card on for this tab                            |
| Outline all components | Boxes every recognised component on the page                    |
| Page map               | Opens the side panel with the page inventory                    |
| Suggested for this page | Up to three presets that match this page, with element counts and top names; **Add** saves one, **Also use here** extends one limited to other sites |
| Legend                 | Your enabled libraries for this site and their colours, in priority order |
| Edit libraries…        | Opens the options page                                          |

The inspector only runs on a tab after you use the popup or a shortcut there.
Chrome blocks extensions on `chrome://` pages and the Chrome Web Store, so the
popup says it can't inspect those.

### Hover inspect

Move the mouse over the page. The nearest component under the cursor gets a
coloured box and a card:

| Card row       | Meaning                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| Pill + name    | The library (its colour and name) and the component's class name, or its tag                  |
| Kind           | `component` or `directive`                                                                    |
| Selector       | The Angular selector from the component list, or the rule that matched                        |
| File           | Source file in the library repo (component-list matches only)                                 |
| Matched by     | The exact rule, e.g. `component list → button[nv-button]` or `acme-*`, and why it won: class name, selector, prefix, list order or an exclude |
| Also matched   | Other libraries that matched too. ⚠ means two libraries claimed it equally                    |
| Directives     | Directives from any library sitting on the same element                                       |
| Inside         | The component's parents, up to four levels, each in its library colour                        |
| Inputs         | Live `@Input` / signal input values (dev builds only)                                         |

Plain HTML that no library claims and that isn't a component is skipped; the box
moves up to the nearest component.

### Pin and $lens

- **Click** while hover inspect is on to pin the card. The page's own click is
  blocked while inspecting, so nothing navigates by accident.
- **Click again** or press **Esc** to unpin. **Esc** with nothing pinned turns
  hover inspect off.
- The last inspected element is `$lens` in the DevTools console, so you can go
  straight to `$lens.getBoundingClientRect()` or `ng.getComponent($lens)`.

### Outline all components

Every recognised component in view gets a dashed box in its library colour and a
small name tag. Outlines follow scrolling and resizing. Turn them on from the
popup or the page map's **Outlines** button.

### Page map

A side panel listing everything the inspector found on the page.

**Header buttons**

| Button    | What it does                                                                  |
| --------- | ----------------------------------------------------------------------------- |
| Outlines  | Toggles outlines without leaving the map                                      |
| Rescan    | Scans again after the page changed (a route change, a dialog opened)          |
| Copy JSON | Copies the whole inventory to the clipboard (see [JSON export](#json-export)) |
| ✕         | Closes the map                                                                |

**Summary**

- One card per library plus Custom: number of instances and distinct types.
- A bar showing each library's share of the page.
- **From a configured library**: the share of components that came from any
  library you defined (everything but Custom), and how many are ambiguous.
- Filter buttons to show or hide each library in the tabs below.
- A note when the page is a production build, and a note naming the slowest
  library when a scan takes over 300 ms.

**Components tab**: one row per component type, sorted by count, with its
selector, source file and any ambiguity. Click a row to scroll to its next
instance and flash it; keep clicking to step through all of them.

**Tree tab**: the components nested the way they sit in the DOM. Click any node
to scroll to it.

**Page info tab**

| Field            | Shows                                                                      |
| ---------------- | -------------------------------------------------------------------------- |
| Title, URL, Language | The page's `<title>`, address and `lang`                               |
| Framework        | Angular version and dev or production mode, or React with names and props  |
| DOM nodes        | Element count and scan time                                                |
| Libraries        | Your enabled libraries in priority order                                   |
| Images           | Image count, with how many lack an `alt` attribute                         |
| Forms · iframes  | Counts (iframe contents are not scanned)                                   |
| Tokens on page   | CSS custom properties per library, from each library's `token:` rules     |
| Component lists  | Components per library from its pack, and when the list was built          |
| Landmarks        | `header`, `nav`, `main`, `aside`, `footer`, ARIA roles, labelled sections; click to jump |
| Headings         | The H1–H6 outline, indented by level; click to jump                        |

#### JSON export

**Copy JSON** produces:

```jsonc
{
  "page": { "title", "url", "lang", "angular", "devMode", "scannedAt", "domNodes" },
  "libraries": [{ "id", "name", "order" }],          // what it classified against
  "summary": { "<libraryId>": { "types", "instances" } },
  "components": [{ "library", "name", "selector", "matchedBy", "file", "instances", "ambiguous" }],
  "headings": [{ "level", "text" }],
  "landmarks": ["main", "section “Checkout”"],
  "tokens": { "<libraryId>": 12 },
  "componentLists": { "<libraryId>": { "count": 192, "builtAt" } }
}
```

Paste it into a ticket, a spreadsheet or a diff to compare runs.

### Libraries (options page)

Open it from the popup (**Edit libraries…**) or the extension's **Details →
Extension options**.

| Control             | What it does                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ |
| Library card        | Name, id, colour, Enabled, Only on (sites), Match rules, Exclude rules, and the pack it came from |
| Id                  | Filled from the name for new libraries; editable                                     |
| ↑ ↓                 | Priority order: higher wins when two libraries match equally                         |
| Duplicate / Delete  | Copy a library as a starting point, or remove it                                     |
| + Add library       | A new card with the next unused colour                                               |
| Presets             | Ready-made rules for 50 popular libraries across React, Angular, Vue, web components, CSS frameworks, design systems, CMSs and page builders (Divi, Elementor); grouped and searchable, also offered on an empty list |
| Component list      | How many components a pack read from source, when; **Drop list** removes it          |
| Export              | Downloads `component-lens-libraries.json`, a pack of your current libraries          |
| Import pack / Paste JSON | Shows what will be added, replaced or changed in Custom before you apply it     |
| Custom              | Whether other Angular hosts, custom elements and named React components show as Custom, and its colour |
| Rule syntax         | Collapsed panel: every rule form and its strength                                    |
| Packs and framework support | Collapsed panel: which frameworks get Match rules, packs built from source and component names, and how to build a pack |
| Save / Discard      | Save is disabled while anything is invalid                                           |

Checks as you type:

- A broken CSS line is marked red with the browser's message.
- Limits: 30 libraries, 200 lines per box, 300 characters per line.
- Lines starting with `#` are kept as comments.

Saving updates every inspected tab straight away. The list is stored on this
computer (`chrome.storage.local`); share it with another machine by exporting
and importing a pack.

### Rules

One rule per line in **Match** or **Exclude**.

| Rule               | Example                       | Matches                                                     | Strength |
| ------------------ | ----------------------------- | ----------------------------------------------------------- | -------- |
| Class name         | `class:AcmeCard`, `class:Acme*` | Angular dev-mode class, or React component name           | 3        |
| CSS selector       | `acme-card`, `button[acme-btn]` | Anything `element.matches()` accepts                      | 2        |
| Tag prefix         | `acme-*`                      | Tag name starts with `acme-`                                | 1        |
| Attribute prefix   | `[data-acme-*]`               | An attribute name starts with `data-acme-` (a directive)    | 1        |
| Class token prefix | `.MuiButton*`                 | A class starts with `MuiButton`; works for React and Vue    | 1        |
| Token prefix       | `token:--acme-`               | Counts CSS custom properties on Page info; never classifies | n/a      |

When several libraries match one element: the strongest rule wins, then a
component beats a directive, then the library higher in the list. **Exclude**
removes a library for the elements it matches. Use it when two libraries ship
the same tag: the example pack excludes Nova UI inside `lg-page-header`, where
Legacy Kit renders its own `nv-tabs` and `nv-badge`.

A library imported from a pack can also carry a **component list**. Its
selectors match at strength 2, and its class names at 3 in dev builds.

### Packs

A pack is one JSON file holding one or more libraries: rules, optional
colours and, optionally, a component list read from Angular source. A library
with no colour keeps the one it already has, or gets an unused one on import.
Build one with the script in this repo and share the file however your team
likes.

The script is not part of the installed extension. Clone this repository, use
Node 24, and have the library's Angular source on the same machine:

```bash
git clone https://github.com/tanmoy-sen-tech/component-lens.git
cd component-lens
npm run pack -- packs/acme/pack.config.json
```

The config names each library and, under `source`, the folder to read. The
script collects every `@Component` and `@Directive` selector, class name and
file, writes `acme.pack.json`, and prints any tag two libraries share so you
can settle it with order or Exclude. Import that file with **Import pack**. The
README walks through each step and the config fields.

Only Angular source can be read. For React, Web Components, Vue, Svelte and
other frameworks, write the pack by hand with Match rules:

| Framework                    | Match rules            | Pack from source | Component names                                  |
| ---------------------------- | ---------------------- | ---------------- | ------------------------------------------------ |
| Angular                      | Yes                    | Yes              | Dev builds                                       |
| React                        | Yes, plus `class:`     | Not supported    | Dev builds; production only with `displayName`   |
| Web Components, Lit, Stencil | Yes, e.g. `sl-*`       | Not supported    | Not supported                                    |
| Vue, Svelte, others          | Yes                    | Not supported    | Not supported                                    |

### Keyboard shortcuts

| Keys          | Action               |
| ------------- | -------------------- |
| `Alt+Shift+I` | Toggle hover inspect |
| `Alt+Shift+M` | Toggle the page map  |
| `Esc`         | Unpin, then stop hover inspect |

Change them at `chrome://extensions/shortcuts`.

### Dev builds and production builds

|                               | Dev build (`ng serve`)       | Production build             |
| ----------------------------- | ---------------------------- | ---------------------------- |
| Real class names              | Yes                          | From a component list only   |
| `class:` rules                | Work                         | Never match                  |
| Input values on the card      | Yes                          | No                           |
| Property-bound directives (`[myTooltip]="x"`) | Seen         | Not visible in the DOM       |
| Selector, prefix, CSS rules   | Work                         | Work                         |

---

## Use cases

### 1. Measure a page's migration between libraries

**Who:** product teams and the design system team.

1. Import a pack with both the old and the new library, then open the **Page map**.
2. Read the counts for each.
3. The **Components** tab lists what is left, biggest first. Click a row to see
   each instance on screen.
4. **Copy JSON** into the migration ticket as the baseline. Repeat each sprint
   and compare.

**Result:** "mostly migrated" becomes "31 of 49 components still on the old
library, 12 of them `LgButtonDirective`".

### 2. Show the remaining work visually

**Who:** leads presenting at planning or a demo.

Turn on **Outlines** and filter the map down to the old library. Every legacy
component is boxed in its colour; take a screenshot. Nobody needs to read code
to see the scope.

### 3. Triage a UI bug to the right team

**Who:** QA, designers, support engineers.

Hover the broken element.

- **A configured library**: a library issue. The card gives the class name and
  source file, so the ticket can point at the exact component.
- **Custom**: the product team's own code.
- ⚠ **ambiguous**: the card shows both claims; mention both in the ticket.

### 4. Design QA against the design system

**Who:** designers reviewing a build.

Hover anything that looks off-brand. If it's **Custom**, it bypasses the design
system and is a candidate for replacement. Check **Tokens on page** for which
libraries' CSS variables are actually loaded.

### 5. Find candidates for new shared components

**Who:** the design system team.

Run the page map across several apps and collect the **Custom** rows. Tags that
keep turning up (`app-status-chip`, `app-empty-state`) are good candidates for a
new shared component, with real usage counts to back the proposal.

### 6. Debug a component in a dev build

**Who:** engineers.

Hover the component in `ng serve`: the card shows its live input values. Pin it
and use `$lens` in the console with Angular's `ng` helpers. **Inside** shows its
parent chain, which helps with content projection and nesting problems.

### 7. Learn an unfamiliar screen

**Who:** new joiners, engineers picking up a feature.

Open the **Tree** tab to see how the screen is composed, then hover parts to
get each component's source file. It's faster than searching the codebase.

### 8. Quick accessibility pass

**Who:** anyone, before a proper audit.

**Page info** lists the heading outline, landmarks and images missing `alt`.
Click any heading or landmark to jump to it. It doesn't replace a real audit,
but it catches skipped heading levels and a missing `main` early.

### 9. Use it for another team's library

**Who:** teams on Material, an in-house kit, or React and Vue apps.

Add a library on the options page, e.g. **Acme UI** with `acme-*`,
`[data-acme-*]`, `.AcmeBtn*`. For Angular libraries, build a pack from source
to get class names and files too. Everything above then works for that library.

### 10. Share one setup across the team

**Who:** a team lead or the design system team.

Build a pack once, or set up the libraries and **Export** them, then commit
the file or post it in the team channel. Teammates **Import pack**, review the preview and
save, so everyone classifies pages the same way.

---

## Privacy and permissions

| Permission  | Why                                                                     |
| ----------- | ----------------------------------------------------------------------- |
| `activeTab` | Runs only on the tab you click the icon or press a shortcut on          |
| `scripting` | Injects the inspector into that tab                                     |
| `storage`   | Keeps your library list on this computer                                |

There are no host permissions and no network calls. Page contents never leave
the browser; **Copy JSON** only writes to your clipboard. See
[PRIVACY.md](../PRIVACY.md).
