const INITIAL_SESSIONS = {
  chatgpt: { completed: 0, failed: 0, status: 'idle', tabId: null },
  gemini: { completed: 0, failed: 0, status: 'idle', tabId: null },
  claude: { completed: 0, failed: 0, status: 'idle', tabId: null }
};

async function persist(data) { await chrome.storage.local.set(data); }

async function getSessionData() {
  const data = await chrome.storage.local.get(['run', 'sessions']);
  return { run: data.run || null, sessions: data.sessions || structuredClone(INITIAL_SESSIONS) };
}

async function addLog(platform, message, level = 'info', taskId = null) {
  const entry = { id: crypto.randomUUID(), timestamp: new Date().toISOString(), platform, message, level, taskId };
  const { logs = [] } = await chrome.storage.local.get('logs');
  await persist({ logs: [entry, ...logs].slice(0, 2000) });
  await broadcastState();
  return entry;
}

async function broadcastState() {
  const data = await getSessionData();
  const { logs = [] } = await chrome.storage.local.get('logs');
  try { await chrome.runtime.sendMessage({ type: 'STATE_CHANGED', data: { ...data, logs } }); } catch (_) {}
}

function platformForUrl(url = '') {
  if (url.startsWith('https://chatgpt.com/')) return 'chatgpt';
  if (url.startsWith('https://gemini.google.com/')) return 'gemini';
  if (url.startsWith('https://claude.ai/')) return 'claude';
  return null;
}

async function findPlatformTab(platform) {
  const tabs = await chrome.tabs.query({});
  const origin = { chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/', claude: 'https://claude.ai/' }[platform];
  return tabs.find(tab => tab.url?.startsWith(origin)); || null;
}

async function detectTabs(platforms) {
  const detected = {};
  for (const platform of platforms) {
    detected[platform] = await findPlatformTab(platform);
  }
  return detected;
}

async function messageTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    return { ok: false, error: 'Platform tab is unavailable or content script could not connect' };
  }
}

async function sleep(ms) { await new Promise(resolve => setTimeout(resolve, ms)); }

async function waitForComposerReady(tabId, timeoutSeconds) {
  const status = await messageTab(tabId, { type: 'CONTENT_STATUS' });
  if (!status?.composer) {
    await sleep(500);
    return messageTab(tabId, { type: 'CONTENT_STATUS' });
  }
  return status;
}

async function runSession(platform, runId) {
  let { run, sessions } = await getSessionData();
  if (!run || run.id !== runId) return;
  const session = sessions[platform];
  if (!session || ['paused', 'stopped', 'completed', 'error'].includes(session.status)) return;

  const tabId = session.tabId;
  if (!tabId) {
    session.status = 'error'; session.error = 'Platform tab not found';
    await persist({ sessions }); await addLog(platform, 'Platform tab not found', 'error', runId); return;
  }

  if (run.mode === 'separate') {
    const newConversation = await messageTab(tabId, { type: 'CONTENT_NEW_CONVERSATION' });
    if (!newConversation?.ok) {
      session.status = 'error'; session.error = newConversation?.error || 'Could not create a new conversation';
      await persist({ sessions }); await addLog(platform, session.error, 'error', runId); return;
    }
  }

  const ready = await waitForComposerReady(tabId, run.timeoutSeconds);
  if (!ready?.composer) {
    session.status = 'error'; session.error = 'Message composer unavailable';
    await persist({ sessions }); await addLog(platform, session.error, 'error', runId); return;
  }

  session.status = 'running';
  await persist({ sessions });
  await addLog(platform, `Starting iteration ${session.completed + 1}`, 'info', runId);

  const submitted = await messageTab(tabId, { type: 'CONTENT_SUBMIT', message: run.message });
  if (!submitted?.ok) {
    session.failed += 1;
    session.status = 'error';
    session.error = submitted?.error || 'Submission could not be confirmed';
    await persist({ sessions }); await addLog(platform, session.error, 'error', runId); return;
  }

  if (run.waitForResponse) {
    const end = Date.now() + run.timeoutSeconds * 1000;
    while (Date.now() < end) {
      const current = (await getSessionData()).sessions[platform];
      if (current.status === 'paused' || current.status === 'stopped') return;
      const status = await messageTab(tabId, { type: 'CONTENT_STATUS' });
      if (status?.busy === false) break;
      await sleep(750);
    }
    const timedStatus = await messageTab(tabId, { type: 'CONTENT_STATUS' });
    if (timedStatus?.busy) {
      session.status = 'error'; session.error = 'Response timeout';
      session.failed += 1; await persist({ sessions });
      await addLog(platform, 'Response timeout', 'error', runId); return;
    }
  }

  const currentRun = (await getSessionData()).run;
  if (!currentRun || currentRun.id !== runId) return;
  const latest = (await getSessionData()).sessions[platform];
  if (latest.status === 'paused' || latest.status === 'stopped') return;

  latest.completed += 1;
  latest.status = latest.completed >= currentRun.repetitionCount ? 'completed' : 'running';
  await persist({ sessions: (await getSessionData()).sessions });
  await addLog(platform, `Message ${latest.completed} completed`, 'info', runId);

  if (latest.completed < currentRun.repetitionCount) {
    await sleep(run.delaySeconds * 1000);
    const recheck = await getSessionData();
    if (recheck.run?.id === runId && recheck.sessions[platform].status === 'running') {
      await runSession(platform, runId);
    }
  } else {
    await broadcastState();
  }
}

async function startRun(payload) {
  const data = await getSessionData();
  for (const [platform, session] of Object.entries(data.sessions)) {
    if (['running', 'paused'].includes(session.status)) {
      return { ok: false, error: 'A platform task is already active. Stop it before starting a duplicate run.' };
    }
  }

  const platforms = payload.platforms.filter(Boolean);
  if (!platforms.length) return { ok: false, error: 'Select at least one platform' };
  if (!payload.message) return { ok: false, error: 'Message is required' };
  const count = Number(payload.repetitionCount);
  if (!Number.isInteger(count) || count < 1) return { ok: false, error: 'Repetition count must be a positive integer' };

  const detected = await detectTabs(platforms);
  const sessions = structuredClone(INITIAL_SESSIONS);
  const run = {
    id: crypto.randomUUID(),
    message: payload.message,
    repetitionCount: count,
    platforms,
    mode: payload.mode,
    delaySeconds: Number(payload.delaySeconds),
    timeoutSeconds: Number(payload.timeoutSeconds),
    waitForResponse: Boolean(payload.waitForResponse),
    createdAt: new Date().toISOString()
  };

  for (const platform of platforms) {
    const tab = detected[platform];
    if (!tab) {
      sessions[platform].status = 'error'; sessions[platform].error = 'Platform tab not found';
      await addLog(platform, 'Platform tab not found', 'error', run.id);
    } else {
      const status = await messageTab(tab.id, { type: 'CONTENT_STATUS' });
      if (!status?.composer) {
        sessions[platform].status = 'error'; sessions[platform].error = 'Composer unavailable or login required';
        await addLog(platform, 'Composer unavailable or login required', 'error', run.id);
      } else {
        sessions[platform].status = 'running'; sessions[platform].tabId = tab.id;
        await addLog(platform, 'Session started', 'info', run.id);
      }
    }
  }

  await persist({ run, sessions });
  await broadcastState();
  for (const platform of platforms) {
    if (sessions[platform].status === 'running') runSession(platform, run.id).catch(async error => {
      await addLog(platform, error.message, 'error', run.id);
      const latest = await getSessionData(); latest.sessions[platform].status = 'error'; latest.sessions[platform].error = error.message;
      await persist({ sessions: latest.sessions });
    });
  }
  return { ok: true, runId: run.id };
}

async function pausePlatform(platform) {
  const data = await getSessionData();
  if (!data.sessions[platform]) return;
  data.sessions[platform].status = 'paused';
  await persist({ sessions: data.sessions }); await addLog(platform, 'Session paused', 'info', data.run?.id);
}

async function resumePlatform(platform) {
  const data = await getSessionData();
  if (!data.run || data.sessions[platform].status !== 'paused') return;
  data.sessions[platform].status = 'running';
  await persist({ sessions: data.sessions }); await addLog(platform, 'Session resumed', 'info', data.run.id);
  runSession(platform, data.run.id);
}

async function stopPlatform(platform) {
  const data = await getSessionData();
  data.sessions[platform].status = 'stopped';
  await persist({ sessions: data.sessions }); await addLog(platform, 'Session stopped', 'info', data.run?.id);
}

chrome.tabs.onRemoved.addListener(async tabId => {
  const data = await getSessionData();
  for (const [platform, session] of Object.entries(data.sessions)) {
    if (session.tabId === tabId && ['running', 'paused'].includes(session.status)) {
      session.status = 'error'; session.error = 'Browser tab closed';
      await addLog(platform, 'Browser tab closed', 'error', data.run?.id);
    }
  }
  await persist({ sessions: data.sessions });
});

chrome.runtime.onStartup.addListener(async () => {
  const data = await getSessionData();
  if (data.run) {
    for (const session of Object.values(data.sessions)) {
      if (session.status === 'running') { session.status = 'paused'; session.error = 'Paused safely after browser restart'; }
    }
    await persist({ sessions: data.sessions }); await broadcastState();
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  (async () => {
    if (request.type === 'START_RUN') sendResponse(await startRun(request.payload));
    else if (request.type === 'PAUSE_PLATFORM') { await pausePlatform(request.platform); sendResponse({ ok:true }); }
    else if (request.type === 'RESUME_PLATFORM') { await resumePlatform(request.platform); sendResponse({ ok:true }); }
    else if (request.type === 'STOP_PLATFORM') { await stopPlatform(request.platform); sendResponse({ ok:true }); }
    else if (request.type === 'GET_STATE') sendResponse(await getSessionData()).catch(() => {});
  })();
  return true;
});
