# Publishing to the Chrome Web Store

The full path from this repo to a public listing, checked against Google's
documentation in December 2026. Dashboard field values are in
[store-listing.md](store-listing.md).

## Before the first upload: in the repo

| Step | Command or file | Status |
|---|---|---|
| Manifest V3, name ≤ 75 chars, description ≤ 132 chars, version | `extension/manifest.json` | Done (129-char description) |
| Icons 16, 32, 48, 128; store icon is 96px art with 16px padding | `npm run icons` | Done |
| Least permissions: `activeTab`, `scripting`, `storage`; no host permissions | `extension/manifest.json` | Done |
| No remote code, no `eval`, no obfuscation, no web fonts, no network calls | `extension/` | Done |
| Privacy policy with Limited Use statement and contact | `PRIVACY.md` | Done |
| Screenshots 1280×800 and 440×280 promo tile | `npm run store-assets` → `docs/store-assets/` | Done |
| Upload ZIP with `manifest.json` at its root | `npm run zip` → `dist/component-lens.zip` | Done |

## Before the first upload: your account and hosting

These need you; nothing in the repo can do them.

1. **Make the privacy policy public.** Push this repo to https://github.com/tanmoy-sen-tech/component-lens as a
   public repository, with Issues turned on (PRIVACY.md points there for
   support). The dashboard needs the policy URL, and it must open without
   signing in.
2. **Turn on 2-Step Verification** on the Google account you will publish with
   (myaccount.google.com/security). It is required to publish or update.
3. **Register as a developer** at the
   [Developer Dashboard](https://chrome.google.com/webstore/devconsole):
   accept the agreement and pay the one-time registration fee (US$5). Use an
   account you will keep: the developer email can't be changed later. Use a
   personal account unless your employer has agreed to publish it.
4. **Account settings:** set a publisher name (shown as "Offered by"), verify
   the contact email, and declare **Non-Trader** if this is a personal, free
   project. Declare Trader if you publish for a business; that needs a legal
   name, phone and address, shown publicly.

## Upload and submit

1. `npm run zip`.
2. Dashboard → **Add new item** → choose `dist/component-lens.zip` → Upload.
3. **Store listing:** paste the description, set Developer Tools and English,
   upload `extension/icons/icon-128.png`, the four screenshots and
   `promo-small.png`.
4. **Privacy:** single purpose, three permission justifications, "No remote
   code", tick Website content, tick the three certifications, paste the
   privacy policy URL.
5. **Distribution:** Free, all regions, Public (or Unlisted).
6. **Test instructions:** paste the GitHub steps, so the reviewer sees results
   without setting anything up.
7. **Submit for review.** Review time varies, and a new account can take
   longer; the dashboard shows the status. If you turn off auto-publish, publish within 30 days of
   approval.

## Updates

Manifest fields can't be edited in the dashboard. For every update:

1. Raise `version` in `extension/manifest.json` and `package.json` (it must be
   higher than the last upload).
2. Run `npm run zip`, then upload `dist/component-lens.zip` on the item's
   **Package** tab and submit it for review. Optionally push a `vX.Y.Z` tag
   too, for a GitHub release with the same ZIP. Automatic store upload from
   the tag is planned but not set up ([releasing.md](releasing.md)).
3. Re-run `npm run store-assets` if the UI changed.

## If it is rejected

The email names a violation code. The likeliest ones for this extension:

| Code | Meaning | Where to look |
|---|---|---|
| Yellow Magnesium | Doesn't work as described | Test instructions; the reviewer must see a result |
| Purple Lithium | Privacy policy missing, unreachable or inaccurate | `PRIVACY.md` URL, Privacy tab ticks |
| Purple Potassium | Permission not needed or not justified | Permission justifications |
| Red Titanium | Obfuscated code | None here; the code is plain source |
| Blue Argon | Remotely hosted code | None here; everything ships in the ZIP |
| Yellow Argon | Keyword spam in the listing | Description |

Fix the issue, raise the version if the code changed, and resubmit, or appeal
from the dashboard.

## Sources

- [Register](https://developer.chrome.com/docs/webstore/register) ·
  [Set up your account](https://developer.chrome.com/docs/webstore/set-up-account) ·
  [Prepare your extension](https://developer.chrome.com/docs/webstore/prepare) ·
  [Publish](https://developer.chrome.com/docs/webstore/publish)
- [Listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) ·
  [Images](https://developer.chrome.com/docs/webstore/images) ·
  [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [Program policies](https://developer.chrome.com/docs/webstore/program-policies/policies) ·
  [MV3 requirements](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) ·
  [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) ·
  [Trader FAQ](https://developer.chrome.com/docs/webstore/program-policies/trader-verification-faq) ·
  [Review process](https://developer.chrome.com/docs/webstore/review-process) ·
  [Troubleshooting violations](https://developer.chrome.com/docs/webstore/troubleshooting)
