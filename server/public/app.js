const POLL_MS = 2000;

const $ = (sel) => document.querySelector(sel);

const serverDot = $('#server-dot');
const serverLabel = $('#server-label');
const meetingList = $('#meeting-list');
const meetingsEmpty = $('#meetings-empty');
const noSelection = $('#no-selection');
const viewer = $('#viewer');
const meetingTitle = $('#meeting-title');
const meetingMeta = $('#meeting-meta');
const liveBadge = $('#live-badge');
const transcript = $('#transcript');
const notesInput = $('#notes-input');
const refreshBtn = $('#refresh-meetings');

let selectedId = null;
let pollTimer = null;
let meetings = [];
let lastCaptionCount = 0;
let userScrolledUp = false;

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : `${iso}Z`);
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function meetingLabel(m) {
  return m.title || m.meet_code || `Reunião #${m.id}`;
}

function notesKey(id) {
  return `meet-transcript-notes-${id}`;
}

async function checkHealth() {
  try {
    const res = await fetch('/health');
    if (!res.ok) throw new Error('offline');
    serverDot.dataset.state = 'ok';
    serverLabel.textContent = 'Servidor online';
    return true;
  } catch {
    serverDot.dataset.state = 'err';
    serverLabel.textContent = 'Servidor offline';
    return false;
  }
}

async function loadMeetings() {
  const res = await fetch('/meetings');
  if (!res.ok) return;
  const data = await res.json();
  meetings = data.meetings || [];
  renderMeetingList();
}

function renderMeetingList() {
  meetingList.innerHTML = '';

  if (!meetings.length) {
    meetingsEmpty.hidden = false;
    return;
  }

  meetingsEmpty.hidden = true;

  for (const m of meetings) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'meeting-item';
    btn.role = 'option';
    btn.dataset.id = m.id;
    btn.setAttribute('aria-selected', String(m.id === selectedId));

    const isLive = !m.ended_at;
    btn.innerHTML = `
      <div class="meeting-item-title">${escapeHtml(meetingLabel(m))}</div>
      <div class="meeting-item-meta">
        <span>${m.caption_count || 0} linhas</span>
        <span>${formatDate(m.started_at)}</span>
        ${isLive ? '<span class="live-dot">● ao vivo</span>' : ''}
      </div>
    `;

    btn.addEventListener('click', () => selectMeeting(m.id));
    li.appendChild(btn);
    meetingList.appendChild(li);
  }
}

async function selectMeeting(id) {
  selectedId = id;
  lastCaptionCount = 0;
  userScrolledUp = false;

  renderMeetingList();
  noSelection.hidden = true;
  viewer.hidden = false;

  const saved = localStorage.getItem(notesKey(id));
  notesInput.value = saved || '';

  await loadTranscript();
  setupPolling();
}

function setupPolling() {
  clearInterval(pollTimer);
  const m = meetings.find((x) => x.id === selectedId);
  if (m && !m.ended_at) {
    pollTimer = setInterval(async () => {
      await loadMeetings();
      await loadTranscript();
    }, POLL_MS);
  }
}

async function loadTranscript() {
  if (!selectedId) return;

  const res = await fetch(`/meetings/${selectedId}/captions`);
  if (!res.ok) return;

  const { meeting, captions } = await res.json();
  const m = meetings.find((x) => x.id === selectedId) || meeting;

  meetingTitle.textContent = meetingLabel(meeting);
  const parts = [
    meeting.meet_code ? `Código: ${meeting.meet_code}` : null,
    `Início: ${formatDate(meeting.started_at)}`,
    meeting.ended_at ? `Fim: ${formatDate(meeting.ended_at)}` : null,
  ].filter(Boolean);
  meetingMeta.textContent = parts.join(' · ');

  const isLive = !meeting.ended_at;
  liveBadge.hidden = !isLive;

  const shouldStick = !userScrolledUp
    && captions.length > lastCaptionCount;
  lastCaptionCount = captions.length;

  renderCaptions(captions);

  if (shouldStick) {
    transcript.scrollTop = transcript.scrollHeight;
  }

  if (m) {
    m.ended_at = meeting.ended_at;
    if (meeting.ended_at) {
      clearInterval(pollTimer);
      renderMeetingList();
    }
  }
}

function renderCaptions(captions) {
  if (!captions.length) {
    transcript.innerHTML = '<p class="transcript-empty">Nenhuma legenda capturada ainda. Ative o CC no Meet e aguarde alguém falar.</p>';
    return;
  }

  transcript.innerHTML = captions.map((cap) => {
    const draft = cap.is_final === 0 ? ' draft' : '';
    const speaker = cap.speaker
      ? `<div class="caption-speaker">${escapeHtml(cap.speaker)}</div>`
      : '';
    return `
      <article class="caption-block">
        <p class="caption-text${draft}">${escapeHtml(cap.text)}</p>
        ${speaker}
      </article>
    `;
  }).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

transcript.addEventListener('scroll', () => {
  const { scrollTop, scrollHeight, clientHeight } = transcript;
  userScrolledUp = scrollHeight - scrollTop - clientHeight > 48;
});

notesInput.addEventListener('input', () => {
  if (selectedId) {
    localStorage.setItem(notesKey(selectedId), notesInput.value);
  }
});

refreshBtn.addEventListener('click', async () => {
  await loadMeetings();
  if (selectedId) await loadTranscript();
});

async function init() {
  const ok = await checkHealth();
  if (ok) await loadMeetings();

  setInterval(checkHealth, 10000);

  const params = new URLSearchParams(location.search);
  const fromUrl = Number(params.get('meeting'));
  if (fromUrl && meetings.some((m) => m.id === fromUrl)) {
    selectMeeting(fromUrl);
    return;
  }

  const live = meetings.find((m) => !m.ended_at);
  if (live) selectMeeting(live.id);
}

init();
