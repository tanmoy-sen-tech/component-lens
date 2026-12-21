import { send } from './inject.js';

const FEATURE = { 'toggle-hover': 'hover', 'toggle-map': 'map' };

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab?.id || !FEATURE[command]) return;
  try {
    await send(tab.id, { cmd: 'toggle', feature: FEATURE[command] });
  } catch (err) {
    console.warn('[Component Lens] cannot run on this page:', err.message);
  }
});
