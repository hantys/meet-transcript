const { MeetCaptionParser: parser } = globalThis;
const { MeetCaptureLogic: logic } = globalThis;

const state = {
  observer: null,
  pollTimer: null,
  region: null,
  regionHow: null,
  meetingId: null,
  ...logic.createCaptureState(),
  stabilityTimer: null,
  capturing: false,
  lastRegionSearchAt: 0,
};

function sendMessage(payload) {
  return chrome.runtime.sendMessage(payload).catch(() => null);
}

function resetCaptureSession() {
  Object.assign(state, logic.createCaptureState());
  clearTimeout(state.stabilityTimer);
  state.stabilityTimer = null;
}

async function ensureMeetingSession() {
  if (state.meetingId) return state.meetingId;

  const response = await sendMessage({
    type: 'START_MEETING',
    url: location.href,
    meetCode: parser.extractMeetCode(location.href),
    title: parser.extractMeetingTitle(),
  });

  if (response?.meetingId) {
    state.meetingId = response.meetingId;
  }

  return state.meetingId;
}

async function pushCaptionUpdate({ speaker, text, isFinal, isNewLine }) {
  const meetingId = await ensureMeetingSession();
  if (!meetingId) return;

  const response = await sendMessage({
    type: isNewLine ? 'CAPTION_LINE' : 'CAPTION_UPDATE',
    meetingId,
    sequence: state.sequence,
    speaker,
    text,
    isFinal,
  });

  if (response?.ok && isNewLine) {
    state.linesSaved += 1;
  }
}

function scheduleStabilityCheck() {
  clearTimeout(state.stabilityTimer);
  state.stabilityTimer = setTimeout(() => {
    void finalizeIfStable();
  }, parser.STABILITY_MS);
}

async function finalizeIfStable() {
  if (!state.capturing || !state.lastText) return;

  if (!logic.shouldFinalizeCaption(state, parser.STABILITY_MS)) {
    scheduleStabilityCheck();
    return;
  }

  await pushCaptionUpdate({
    speaker: state.lastSpeaker,
    text: state.lastText,
    isFinal: true,
    isNewLine: false,
  });
}

async function applyCaptionPlan(plan) {
  if (plan.type === 'speaker_change') {
    await pushCaptionUpdate(plan.finalize);
    logic.applyCaptionPlan(state, plan);
    await pushCaptionUpdate(plan.newLine);
    scheduleStabilityCheck();
    return;
  }

  if (plan.type === 'new_line' || plan.type === 'update') {
    logic.applyCaptionPlan(state, plan);
    await pushCaptionUpdate(plan.caption);
    scheduleStabilityCheck();
  }
}

function shouldRefreshCaptionRegion(rows) {
  if (!state.region) return true;
  if (rows.length > 0) return false;

  const now = Date.now();
  if (now - state.lastRegionSearchAt < parser.REGION_RETRY_MS) return false;

  if (state.lastText && parser.isUiChromeText(state.lastText)) return true;
  return !parser.hasCaptionMarkers(state.region);
}

function setCaptionRegion(found) {
  if (!found) return false;

  const changed = state.region !== found.region;
  state.region = found.region;
  state.regionHow = found.how;
  state.lastRegionSearchAt = Date.now();

  if (changed) {
    sendMessage({ type: 'CAPTION_REGION_FOUND', how: found.how });
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
      startObserver();
    }
  }

  return true;
}

function processCaptionRows(rows) {
  if (!rows.length) return;

  const latest = rows[rows.length - 1];
  if (parser.isUiChromeText(latest.text)) return;
  const plan = logic.planCaptionUpdate(
    state,
    { speaker: latest.speaker, text: latest.text },
    parser.cleanText,
  );

  if (plan.type === 'noop') return;
  void applyCaptionPlan(plan);
}

function scanCaptions() {
  let rows = [];
  if (state.region) {
    rows = parser.getCaptionRows(state.region);
  }

  if (shouldRefreshCaptionRegion(rows)) {
    const found = parser.findCaptionRegion();
    state.lastRegionSearchAt = Date.now();
    if (!setCaptionRegion(found)) return;
    rows = parser.getCaptionRows(state.region);
  }

  processCaptionRows(rows);
}

function startObserver() {
  if (state.observer) return;

  state.observer = new MutationObserver(() => {
    scanCaptions();
  });

  const observeTarget = state.region || document.body;
  state.observer.observe(observeTarget, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

function startPolling() {
  if (state.pollTimer) return;
  state.pollTimer = setInterval(scanCaptions, parser.POLL_MS);
}

function stopCapture() {
  state.capturing = false;

  if (state.observer) {
    state.observer.disconnect();
    state.observer = null;
  }

  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }

  clearTimeout(state.stabilityTimer);
  state.stabilityTimer = null;
  state.region = null;
}

async function startCapture() {
  if (state.capturing) return { ok: true, already: true };

  resetCaptureSession();
  state.capturing = true;

  setCaptionRegion(parser.findCaptionRegion());

  await ensureMeetingSession();
  startObserver();
  startPolling();
  scanCaptions();

  return { ok: true, meetingId: state.meetingId };
}

async function endMeetingSession() {
  if (state.lastText) {
    await pushCaptionUpdate({
      speaker: state.lastSpeaker,
      text: state.lastText,
      isFinal: true,
      isNewLine: false,
    });
  }

  if (state.meetingId) {
    await sendMessage({ type: 'END_MEETING', meetingId: state.meetingId });
  }

  stopCapture();
  state.meetingId = null;
  resetCaptureSession();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'GET_STATUS') {
    sendResponse({
      capturing: state.capturing,
      meetingId: state.meetingId,
      linesSaved: state.linesSaved,
      hasCaptionRegion: Boolean(state.region && parser.hasCaptionMarkers(state.region)),
      regionHow: state.regionHow,
      url: location.href,
    });
    return true;
  }

  if (message?.type === 'START_CAPTURE') {
    startCapture().then(sendResponse);
    return true;
  }

  if (message?.type === 'STOP_CAPTURE') {
    endMeetingSession().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});

function isInCall() {
  return /meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i.test(location.href);
}

if (isInCall()) {
  startCapture();
}

window.addEventListener('beforeunload', () => {
  if (!state.meetingId) return;
  fetch(`http://127.0.0.1:3847/meetings/${state.meetingId}/end`, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  }).catch(() => {});
});
