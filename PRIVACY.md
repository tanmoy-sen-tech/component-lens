# Component Lens privacy policy

Effective date: 21 December 2026

Component Lens does not collect, sell or send any personal data or website
content. Everything it reads stays in your browser.

## What it reads

- **The page you inspect.** Only after you click the Component Lens toolbar
  button or press one of its shortcuts on that tab. It reads the page's
  elements, tag names, attributes, classes and CSS custom properties and, in
  Angular dev builds, component class names and input values, to label
  components on screen.
- **Your library list.** The libraries and packs you add on the options page.

To read Angular dev-mode information, a small helper script runs inside the
page itself. It answers the inspector through in-page DOM events and makes the
element you pinned available as `$lens` in the DevTools console. It sends
nothing anywhere.

## Where data goes

- Page data stays in the tab. It is shown on screen and discarded when you
  close or reload the page.
- Your library list is saved with `chrome.storage.local`, on this computer only.
- **Copy JSON** writes to your clipboard. **Export** saves a file you choose.
  Nothing else leaves the browser.

Component Lens makes no network requests, has no analytics or advertising, and
uses no remote code. No data is sold, shared with or transferred to anyone, and
none is used for any purpose other than showing you which library a component
comes from.

The use of information received by Component Lens adheres to the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq),
including the Limited Use requirements.

## Permissions

| Permission  | Why                                                               |
| ----------- | ----------------------------------------------------------------- |
| `activeTab` | Runs only on the tab where you click the icon or press a shortcut |
| `scripting` | Adds the inspector to that tab                                    |
| `storage`   | Keeps your library list on this computer                          |

There are no host permissions, so it cannot read any site on its own.

## Changes

If this policy changes, the new version is published at the same address with
a new effective date.

## Contact

Questions about this policy: open an issue at
<https://github.com/tanmoy-sen-tech/component-lens/issues>.
