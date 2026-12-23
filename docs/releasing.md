# Releasing

> **Status: automatic store upload is planned, not set up.** None of the five `CWS_*`
> secrets exist yet, so every release so far skipped the store step (the v2.0.0 run
> ended with "Chrome Web Store upload skipped. Missing secrets"). Until the
> [one-time setup](#planned-automatic-store-uploads-one-time-setup) is done, upload each
> version by hand: `npm run zip`, then the item's **Package** tab in the
> [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

Pushing a version tag runs [`.github/workflows/release.yml`](../.github/workflows/release.yml):

```
git tag vX.Y.Z → build (npm run check, zip) → GitHub release with the ZIP → Chrome Web Store upload + submit (planned: skipped today)
```

The store step runs only when the five `CWS_*` secrets below exist. Without them the
release still builds and attaches the ZIP, and the store job ends with a notice.

## Cut a release

1. Bump `version` in both `extension/manifest.json` and `package.json` (they must match;
   the store rejects a version that is not higher than the last upload).
2. Run `npm run check`, commit, and push `main`.
3. Tag and push the tag (one tag per push: GitHub starts no run when more than
   three tags are pushed at once):

   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

4. Watch the **release** run under the repository's Actions tab. The build fails early if
   the tag does not match the manifest version.
5. Until the store secrets exist, upload `dist/component-lens.zip` (from `npm run zip`, or
   the GitHub release) on the item's **Package** tab and submit it for review.
6. The store review result arrives by email and in the Developer Dashboard. Once approved
   the version goes live (or waits for you, if you chose staged publishing).

To retry a release, open its run under Actions and choose **Re-run all jobs**. A re-run
reads the secrets as they are now, so this also works after you add them. The GitHub
release is updated in place.

Or run it by hand: Actions → **release** → **Run workflow**, enter the tag. Tick
**skip_upload** when the store already has the ZIP but the submit failed; the store
rejects a second upload of the same version. Only tags that contain `release.yml` and
`scripts/publish-cws.mjs` can be released this way.

## Planned: automatic store uploads (one-time setup)

Not done yet. Once these steps are complete, tag pushes upload and submit to the store,
and the status note at the top of this page can go.

The Chrome Web Store API can update an item but cannot create one, so **the first version
(v1.0.0) is uploaded by hand**: follow [publishing.md](publishing.md) and fill in the
Store listing, Privacy and Distribution tabs in the
[Developer Dashboard](https://chrome.google.com/webstore/devconsole). After that:

1. **IDs.** Copy the item's 32-letter **Extension ID** from the dashboard, and the
   **Publisher ID** from Publisher → Settings.
2. **Google Cloud project.** In the [Google Cloud console](https://console.cloud.google.com/),
   create a project and enable the **Chrome Web Store API**.
3. **Consent screen.** Under Google Auth Platform, set up the OAuth consent screen as
   *External*, and add the Google account that owns the store item as a **test user**.
4. **OAuth client.** Create an OAuth client ID of type **Desktop app**. Note its client ID
   and client secret.
5. **Refresh token.** Signed in as the account that owns the item:
   1. Open this URL with your client ID filled in, and approve:

      ```
      https://accounts.google.com/o/oauth2/auth?response_type=code&scope=https://www.googleapis.com/auth/chromewebstore&access_type=offline&prompt=consent&redirect_uri=http://localhost&client_id=YOUR_CLIENT_ID
      ```

   2. The browser lands on a `http://localhost/?code=…` page that does not load. Copy the
      `code` value from the address bar.
   3. Exchange it for a refresh token:

      ```bash
      curl -s https://oauth2.googleapis.com/token -d client_id=YOUR_CLIENT_ID -d client_secret=YOUR_CLIENT_SECRET -d code=YOUR_CODE -d grant_type=authorization_code -d redirect_uri=http://localhost
      ```

   4. Keep the `refresh_token` from the response. While the consent screen's publishing
      status is *Testing*, Google expires refresh tokens after 7 days. Switch it to
      *In production* and repeat this step so the token lasts; for your own account you can click
      through the "unverified app" warning.
6. **GitHub environment and secrets.** In the repository, Settings → Environments → New
   environment **chrome-web-store**. Add these environment secrets:

   | Secret | Value |
   |---|---|
   | `CWS_CLIENT_ID` | OAuth client ID |
   | `CWS_CLIENT_SECRET` | OAuth client secret |
   | `CWS_REFRESH_TOKEN` | Refresh token from step 5 |
   | `CWS_PUBLISHER_ID` | Publisher ID |
   | `CWS_EXTENSION_ID` | Extension ID |

7. **Approval (recommended).** On the same environment, add yourself under **Required
   reviewers** so each store submission waits for your click. Anyone who can push a tag
   could otherwise run that commit's code with the store secrets. Under **Deployment
   branches and tags**, allow the tag pattern `v*` and the branch `main` (manual runs start
   from `main`).
8. **Optional staged publishing.** Add a repository variable `CWS_PUBLISH_TYPE` set to
   `STAGED_PUBLISH` to hold each approved version until you press Publish in the dashboard.

Check the credentials without uploading anything:

```bash
CWS_DRY_RUN=1 CWS_CLIENT_ID=… CWS_CLIENT_SECRET=… CWS_REFRESH_TOKEN=… CWS_PUBLISHER_ID=… CWS_EXTENSION_ID=… node scripts/publish-cws.mjs dist/component-lens.zip
```

## How the store step works

[`scripts/publish-cws.mjs`](../scripts/publish-cws.mjs) uses the Chrome Web Store API v2
and has no dependencies:

1. Exchanges the refresh token for an access token, and stops if a submission is already
   pending review.
2. Uploads the ZIP (`…/items/{id}:upload`) and polls `:fetchStatus` until processing ends,
   then checks the uploaded version matches the tag.
3. Submits it with `:publish` and prints any warnings. The job succeeds once the item is
   pending review (or staged or published).

Common failures (the API's error reason, where it gives one, is printed with the HTTP
status):

| Error | Cause |
|---|---|
| `invalid_grant` on the token exchange | Refresh token expired or revoked: redo step 5 |
| HTTP 403 | The token's account does not own the item, or the API is not enabled |
| Upload `FAILED`, or a version error | The version is not higher than the last upload, or the ZIP is invalid |
| HTTP 400 on publish | A dashboard requirement is incomplete (listing, privacy, 2-Step Verification) |
| "already pending review" | A submission is in review: wait, or cancel it in the dashboard |
| "Upload not finished" | The store is slow: check the dashboard, then re-run with **skip_upload** |
