#!/usr/bin/env node
// Uploads a ZIP to an existing Chrome Web Store item and submits it for review,
// using the Chrome Web Store API v2. Run by .github/workflows/release.yml.
//
//   node scripts/publish-cws.mjs dist/component-lens.zip
//
// Needs these environment variables (see docs/releasing.md):
//   CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN  OAuth client and refresh token
//   CWS_PUBLISHER_ID                                     Publisher ID (Developer Dashboard → Publisher → Settings)
//   CWS_EXTENSION_ID                                     The item's 32-letter ID
// Optional:
//   CWS_PUBLISH_TYPE   DEFAULT_PUBLISH (live once approved, the default) or STAGED_PUBLISH
//   CWS_DRY_RUN=1      Check credentials and the item's status, upload nothing
//   CWS_SKIP_UPLOAD=1  Submit the version already uploaded (after a run whose
//                      upload worked but whose submit failed)
//   CWS_EXPECT_VERSION Version (or vX.Y.Z tag) the upload must report
//
// The API can update an item but not create one: the first version is uploaded
// by hand in the Developer Dashboard.

import { readFileSync } from 'node:fs';

const TOKEN_URL = process.env.CWS_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const API = process.env.CWS_API_BASE || 'https://chromewebstore.googleapis.com';
const POLL_MS = Number(process.env.CWS_POLL_MS || 5000);
const POLL_LIMIT = 24; // about two minutes at the default interval

function need(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// Never print secrets: error bodies from Google don't contain them, but be safe.
function redact(text) {
  let out = String(text);
  for (const name of ['CWS_CLIENT_SECRET', 'CWS_REFRESH_TOKEN']) {
    const v = process.env[name];
    if (v) out = out.split(v).join('***');
  }
  return out;
}

async function call(label, url, init) {
  const res = await fetch(url, init);
  const text = await res.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!res.ok) {
    // API v2 errors follow AIP-193: error.status, error.message, error.details[].reason.
    const reason = body?.error?.details?.find((d) => d.reason)?.reason;
    throw new Error(`${label} failed: HTTP ${res.status}${reason ? ` ${reason}` : ''}: ${redact(body?.error?.message || text).slice(0, 500)}`);
  }
  return body;
}

async function accessToken() {
  const form = new URLSearchParams({
    client_id: need('CWS_CLIENT_ID'),
    client_secret: need('CWS_CLIENT_SECRET'),
    refresh_token: need('CWS_REFRESH_TOKEN'),
    grant_type: 'refresh_token',
  });
  const body = await call('Token exchange', TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  if (!body.access_token) throw new Error('Token exchange returned no access_token');
  return body.access_token;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The reference docs spell the in-progress state two ways; accept both.
const IN_PROGRESS = new Set(['IN_PROGRESS', 'UPLOAD_IN_PROGRESS']);

async function uploadZip(zipPath, itemPath, auth, status) {
  const zip = readFileSync(zipPath);
  console.log(`Uploading ${zipPath} (${zip.length} bytes)…`);
  const upload = await call('Upload', `${API}/upload/v2/${itemPath}:upload`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/zip' },
    body: zip,
  });
  let state = upload.uploadState;
  for (let i = 0; IN_PROGRESS.has(state) && i < POLL_LIMIT; i++) {
    await sleep(POLL_MS);
    state = (await status()).lastAsyncUploadState;
    console.log(`  upload ${state}`);
  }
  if (!state || IN_PROGRESS.has(state)) {
    throw new Error(`Upload not finished (state ${state || 'unknown'}). Check the Developer Dashboard, then re-run with skip_upload (CWS_SKIP_UPLOAD=1).`);
  }
  if (state !== 'SUCCEEDED') {
    throw new Error(`Upload ${state}. The version must be higher than the last upload, and the ZIP must be valid.`);
  }
  const expected = process.env.CWS_EXPECT_VERSION?.replace(/^v/, '');
  if (upload.crxVersion && expected && upload.crxVersion !== expected) {
    throw new Error(`Uploaded version ${upload.crxVersion} does not match ${expected}`);
  }
  console.log(`Uploaded version ${upload.crxVersion || expected || '(still processing)'}.`);
}

async function main() {
  const zipPath = process.argv[2];
  if (!zipPath) throw new Error('Usage: node scripts/publish-cws.mjs <file.zip>');
  const publisher = need('CWS_PUBLISHER_ID');
  const item = need('CWS_EXTENSION_ID');
  const publishType = process.env.CWS_PUBLISH_TYPE || 'DEFAULT_PUBLISH';
  if (!['DEFAULT_PUBLISH', 'STAGED_PUBLISH'].includes(publishType)) {
    throw new Error(`CWS_PUBLISH_TYPE must be DEFAULT_PUBLISH or STAGED_PUBLISH, not ${publishType}`);
  }
  const itemPath = `publishers/${encodeURIComponent(publisher)}/items/${encodeURIComponent(item)}`;

  const token = await accessToken();
  const auth = { authorization: `Bearer ${token}` };
  const status = () => call('Fetch status', `${API}/v2/${itemPath}:fetchStatus`, { headers: auth });

  const before = await status();
  const published = before.publishedItemRevisionStatus?.distributionChannels?.[0]?.crxVersion;
  const pending = before.submittedItemRevisionStatus?.state;
  console.log(`Item ${item}: published version ${published || 'none'}${pending ? `, submission ${pending}` : ''}`);
  if (before.takenDown) throw new Error('The item is taken down; resolve it in the Developer Dashboard first');
  if (pending === 'PENDING_REVIEW') {
    throw new Error('A submission is already pending review: wait for it, or cancel it in the Developer Dashboard');
  }
  if (process.env.CWS_DRY_RUN === '1') {
    console.log('Dry run: credentials and item are OK, nothing uploaded.');
    return;
  }
  if (process.env.CWS_SKIP_UPLOAD === '1') console.log('Skipping the upload: submitting the version already uploaded.');
  else await uploadZip(zipPath, itemPath, auth, status);

  const result = await call('Publish', `${API}/v2/${itemPath}:publish`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ publishType }),
  });
  for (const w of result.warningInfo?.warnings || []) console.log(`::warning::Chrome Web Store: ${w.reason}: ${w.description}`);
  const ok = ['PENDING_REVIEW', 'STAGED', 'PUBLISHED', 'PUBLISHED_TO_TESTERS'];
  if (!ok.includes(result.state)) throw new Error(`Publish returned state ${result.state}`);
  console.log(`Submitted: ${result.state}. Review results arrive by email and in the Developer Dashboard.`);
}

main().catch((err) => {
  // A workflow command ends at a newline, so escape them to keep the whole message.
  const msg = redact(err.message).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.error(`::error::${msg}`);
  process.exit(1);
});
