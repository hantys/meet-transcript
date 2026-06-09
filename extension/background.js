importScripts('server-client.js');

const SERVER_URL = 'http://127.0.0.1:3847';
const client = MeetServerClient.createServerClient(SERVER_URL);

async function checkServer() {
  return client.checkServer();
}

async function startMeeting(payload) {
  return client.startMeeting(payload);
}

async function endMeeting(meetingId) {
  return client.endMeeting(meetingId);
}

async function saveCaptionLine(payload) {
  return client.saveCaptionLine(payload);
}

async function updateCaptionLine(payload) {
  return client.updateCaptionLine(payload);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === 'CHECK_SERVER') {
        sendResponse(await checkServer());
        return;
      }

      if (message.type === 'START_MEETING') {
        const meetingId = await startMeeting(message);
        sendResponse({ ok: true, meetingId });
        return;
      }

      if (message.type === 'END_MEETING') {
        await endMeeting(message.meetingId);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'CAPTION_LINE') {
        await saveCaptionLine(message);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'CAPTION_UPDATE') {
        await updateCaptionLine(message);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'OPEN_VIEWER') {
        const meetingId = message.meetingId;
        const url = meetingId ? `${SERVER_URL}/?meeting=${meetingId}` : SERVER_URL;
        await chrome.tabs.create({ url });
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: 'tipo desconhecido' });
    } catch (error) {
      sendResponse({ ok: false, error: error.message });
    }
  })();

  return true;
});

chrome.alarms.create('keepalive', { periodInMinutes: 0.4 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'keepalive') return;
  await checkServer();
});
