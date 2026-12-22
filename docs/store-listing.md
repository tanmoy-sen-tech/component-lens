# Chrome Web Store listing

Everything to enter in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole),
tab by tab. The full submission checklist is in [publishing.md](publishing.md).

## Package

Upload `dist/component-lens.zip` from `npm run zip`.

## Store listing tab

### Name and summary

These come from `extension/manifest.json` and can't be edited in the dashboard.
To change them, edit the manifest, bump `version` and upload again.

- **Name:** Component Lens
- **Summary:** Hover any element to see which component library it comes from. Define libraries by selector or import a pack. Page map included.

### Description

```text
Component Lens tells you which component library every element on a page comes from.

Describe your libraries once, by typing selector rules (acme-*, [data-acme-*], .AcmeButton*, any CSS selector) or by importing a pack built from your component source code. Presets cover 50 popular libraries in one click, including MUI, Ant Design, Mantine, Angular Material, PrimeNG, Vuetify, Element Plus, Quasar, Bootstrap, Bulma, Shoelace, Ionic, Carbon, Primer, PatternFly, GOV.UK Frontend, WordPress blocks, Divi and Elementor, and the popup suggests the ones that match the page you're on. Then:

• Hover inspect: the library, component name, selector, source file and the rule that matched, plus live inputs in Angular dev builds and props for React components.
• Outlines: every component on the page boxed in its library's colour.
• Page map: counts per library, a sorted inventory, the component tree, headings, landmarks and design tokens, with a JSON export.
• Ambiguity flags: when two libraries claim the same element, you see both.
• Only on: limit a library to the sites that use it (acme.com, *.acme.com, localhost:4200), so its rules never misfire elsewhere.

Use it to measure a migration from one design system to another, route UI bugs to the right team, check a build against your design system, or learn how an unfamiliar screen is put together.

Works with any framework through selector rules, with Angular dev builds for real class names and input values, and with React for component names and props. Custom elements on any site show up straight away.

Private by design: it only runs on a tab after you click it, makes no network requests, and keeps your settings on your computer.

Angular is a trademark of Google LLC. Component Lens is not affiliated with or endorsed by Google.
```

### Category and language

- **Category:** Developer Tools
- **Language:** English

### Graphics

| Asset | Size | File | Required |
|---|---|---|---|
| Store icon | 128×128 | `extension/icons/icon-128.png` | Yes |
| Screenshots | 1280×800 | `docs/store-assets/screenshot-*.png` | At least 1 |
| Small promo tile | 440×280 | `docs/store-assets/promo-small.png` | Recommended |

Rebuild the screenshots and tile with `npm run store-assets`.

Optional: a **Global promo video** (a YouTube URL). Upload the video to YouTube
(public or unlisted) and paste the link.

### Additional fields

- **Homepage URL:** https://github.com/tanmoy-sen-tech/component-lens
- **Support URL:** https://github.com/tanmoy-sen-tech/component-lens/issues

## Privacy tab

### Single purpose

```text
Identify which component library the elements on the current page belong to, by matching them against libraries the user defines.
```

### Permission justifications

- **activeTab:** Component Lens inspects only the tab where the user clicks the toolbar button or presses a Component Lens shortcut. It has no host permissions.
- **scripting:** Injects the inspector scripts into that tab when the user opens Component Lens there, to read the page's elements and draw the hover card, outlines and page map.
- **storage:** Saves the user's library definitions locally with chrome.storage.local.

### Remote code

Select **No, I am not using remote code.**

### Data usage

Tick **Website content**. Component Lens reads element tags, attributes,
classes, component inputs in Angular dev builds, and React component names and
props on the active tab when the user invokes it. It processes this only in the browser and never transmits it.
Leave every other data type unticked.

Then tick all three certifications:

- I do not sell or transfer user data to third parties, apart from the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

### Privacy policy URL

https://github.com/tanmoy-sen-tech/component-lens/blob/main/PRIVACY.md

It must open without signing in, so the repository has to be public first.

## Distribution tab

- **Payment:** Free
- **Visibility:** Public (or Unlisted to share by link only)
- **Regions:** All regions

## Test instructions tab

Component Lens starts with no libraries, so give reviewers these steps:

```text
No login or setup is needed.

1. Open https://github.com/ (any repository page).
2. Click the Component Lens toolbar icon and turn on "Page map". GitHub's custom elements (relative-time, clipboard-copy, tool-tip) are listed as Custom.
3. Turn on "Hover inspect" and hover a timestamp: the card shows <relative-time> as Custom.
4. Click "Edit libraries…", then "+ Add library". Name it "GitHub elements", replace the Match rules with:
   relative-time
   clipboard-copy
   tool-tip
   and click Save.
5. Go back to the GitHub tab: the open page map updates straight away, and those elements now show under "GitHub elements" in its colour.
```
