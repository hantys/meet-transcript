const serverDot = document.getElementById('server-dot');
const serverStatus = document.getElementById('server-status');
const captureDot = document.getElementById('capture-dot');
const captureStatus = document.getElementById('capture-status');
const linesCount = document.getElementById('lines-count');
const meetingIdEl = document.getElementById('meeting-id');
const regionStatus = document.getElementById('region-status');
const refreshBtn = document.getElementById('refresh-btn');
const toggleBtn = document.getElementById('toggle-btn');
const openViewerBtn = document.getElementById('open-viewer-btn');

let capturing = false;

function setDot(el, state) {
  el.className = `dot ${state}`;
}

async function getActiveMeetTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url?.includes('meet.google.com')) return tab;
  return null;
}

async function sendToMeetTab(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message).catch(() => null);
}

async function refresh() {
  const server = await chrome.runtime.sendMessage({ type: 'CHECK_SERVER' });
  if (server?.online) {
    setDot(serverDot, 'ok');
    serverStatus.textContent = 'Servidor online';
  } else {
    setDot(serverDot, 'err');
    serverStatus.textContent = 'Servidor offline — rode npm run server';
  }

  const tab = await getActiveMeetTab();
  if (!tab) {
    setDot(captureDot, 'warn');
    captureStatus.textContent = 'Abra uma reunião do Google Meet';
    linesCount.textContent = '0';
    meetingIdEl.textContent = '—';
    regionStatus.textContent = '—';
    toggleBtn.textContent = 'Iniciar captura';
    capturing = false;
    return;
  }

  const status = await sendToMeetTab(tab.id, { type: 'GET_STATUS' });
  if (!status) {
    setDot(captureDot, 'warn');
    captureStatus.textContent = 'Recarregue a aba do Meet (F5)';
    linesCount.textContent = '0';
    meetingIdEl.textContent = '—';
    regionStatus.textContent = '—';
    toggleBtn.textContent = 'Iniciar captura';
    capturing = false;
    return;
  }

  capturing = Boolean(status.capturing);

  if (capturing) {
    setDot(captureDot, 'ok');
    captureStatus.textContent = 'Capturando legendas';
    toggleBtn.textContent = 'Parar captura';
  } else {
    setDot(captureDot, 'warn');
    captureStatus.textContent = 'Captura pausada';
    toggleBtn.textContent = 'Iniciar captura';
  }

  linesCount.textContent = String(status.linesSaved ?? 0);
  meetingIdEl.textContent = status.meetingId ? String(status.meetingId) : '—';
  regionStatus.textContent = status.hasCaptionRegion ? 'Detectada' : 'Não encontrada — ative CC';
}

toggleBtn.addEventListener('click', async () => {
  const tab = await getActiveMeetTab();
  if (!tab) return;

  const type = capturing ? 'STOP_CAPTURE' : 'START_CAPTURE';
  const ok = await sendToMeetTab(tab.id, { type });
  if (!ok) {
    setDot(captureDot, 'warn');
    captureStatus.textContent = 'Recarregue a aba do Meet (F5)';
    return;
  }

  await refresh();
});

openViewerBtn.addEventListener('click', async () => {
  const server = await chrome.runtime.sendMessage({ type: 'CHECK_SERVER' });
  const base = server?.url || 'http://127.0.0.1:3847';
  const status = await getActiveMeetTab().then((tab) =>
    tab ? sendToMeetTab(tab.id, { type: 'GET_STATUS' }) : null,
  );
  const meetingId = status?.meetingId;
  const url = meetingId ? `${base}/?meeting=${meetingId}` : base;
  chrome.tabs.create({ url });
});

refreshBtn.addEventListener('click', refresh);
refresh();

setInterval(refresh, 3000);
