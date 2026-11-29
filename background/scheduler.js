export async function sendRunCommand(command, payload = {}) { return chrome.runtime.sendMessage({ type: command, payload }); }
