export async function send(type, payload = {}) { return chrome.runtime.sendMessage({ type, payload }); }
