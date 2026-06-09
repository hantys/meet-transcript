const EXTENSION_ORIGIN = /^chrome-extension:\/\//;

function truncate(text, max = 100) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (!value) return '(vazio)';
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString('pt-BR', { hour12: false });
}

function isExtensionRequest(req) {
  const origin = req.get('origin') || '';
  return EXTENSION_ORIGIN.test(origin);
}

function createLogger({ write = (line) => console.log(line) } = {}) {
  const connectedExtensions = new Set();
  const patchThrottle = new Map();

  const logger = {
    write,

    log(line) {
      logger.write(`[${formatTime()}] ${line}`);
    },

    extensionConnected(req) {
      if (!isExtensionRequest(req)) return;

      const origin = req.get('origin');
      if (connectedExtensions.has(origin)) return;

      connectedExtensions.add(origin);
      const shortId = origin.replace('chrome-extension://', '').slice(0, 8);
      logger.log(`extensão conectada (${shortId}…)`);
    },

    meetingStarted(meeting) {
      const code = meeting.meet_code || 'sem código';
      const title = meeting.title ? ` — ${meeting.title}` : '';
      logger.log(`reunião #${meeting.id} iniciada (${code})${title}`);
    },

    meetingEnded(meeting) {
      logger.log(`reunião #${meeting.id} encerrada`);
    },

    captionInserted({ meetingId, sequence, speaker, text, isFinal }) {
      const who = speaker ? `${speaker}: ` : '';
      const finalMark = isFinal ? ' [final]' : '';
      logger.log(`#${meetingId} · seq ${sequence} · ${who}${truncate(text)}${finalMark}`);
    },

    captionUpdated({ meetingId, text, isFinal }) {
      const key = String(meetingId);
      const now = Date.now();

      if (!isFinal) {
        const last = patchThrottle.get(key) || 0;
        if (now - last < 1000) return;
        patchThrottle.set(key, now);
      } else {
        patchThrottle.delete(key);
      }

      const finalMark = isFinal ? ' [final]' : '';
      logger.log(`#${meetingId} · ↻ ${truncate(text)}${finalMark}`);
    },

    reset() {
      connectedExtensions.clear();
      patchThrottle.clear();
    },
  };

  return logger;
}

const defaultLogger = createLogger();

export {
  createLogger,
  truncate,
  formatTime,
  isExtensionRequest,
  defaultLogger as logger,
};
