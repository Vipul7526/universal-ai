export async function addLog(platform, message, level = 'info', taskId = null) {
  const entry = { id: crypto.randomUUID(), timestamp: new Date().toISOString(), platform, message, level, taskId };
  const { logs = [] } = await chrome.storage.local.get('logs');
  await chrome.storage.local.set({ logs: [entry, ...logs].slice(0, 2000) });
  return entry;
}
