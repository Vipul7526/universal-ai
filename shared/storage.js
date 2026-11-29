export function setState(partial) { return chrome.storage.local.set(partial); }
export function getState(keys) { return chrome.storage.local.get(keys); }
export async function saveSettings(settings) { await chrome.storage.local.set({ settings }); }
export async function loadSettings() { const { settings } = await chrome.storage.local.get('settings'); return settings || null; }
