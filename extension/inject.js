// Injects the inspector into a tab once, on demand (activeTab: nothing runs on a
// page until you click the toolbar button or press a shortcut there).
export const CONFIG_KEY = 'cl.config';

// Libraries live in local storage only: packs carry component lists that are
// far bigger than Chrome sync allows. Teams share them as pack files instead.
export async function readConfig() {
  return (await chrome.storage.local.get(CONFIG_KEY))[CONFIG_KEY] ?? null;
}

export async function ensureInjected(tabId) {
  const [{ result: loaded }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => Boolean(globalThis.__CL__),
  });
  if (loaded) return;
  // The bridge runs in the page's own world so it can reach Angular's dev-mode `ng` global.
  await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', files: ['bridge.js'] });
  // The saved config travels as data (structured-cloned) and is validated again
  // by content.js; it is never evaluated as code.
  const config = await readConfig();
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (c) => { globalThis.__CL_CONFIG__ = c; },
    args: [config],
  });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['rules.js', 'presets.js', 'suggest.js', 'content.js'] });
}

export async function send(tabId, message) {
  await ensureInjected(tabId);
  return chrome.tabs.sendMessage(tabId, message);
}
