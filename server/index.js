import cors from 'cors';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createMeeting,
  endMeeting,
  getDbPath,
  getMeeting,
  insertCaption,
  listCaptions,
  listMeetings,
  updateLastCaption,
} from './db.js';
import { logger } from './logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const PORT = Number(process.env.PORT) || 3847;
const HOST = process.env.HOST || '127.0.0.1';

const app = express();

app.use(cors({
  origin(origin, callback) {
    if (!origin
      || origin.startsWith('chrome-extension://')
      || origin === 'null') {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(PUBLIC_DIR));

app.get('/health', (req, res) => {
  logger.extensionConnected(req);
  res.json({ ok: true, db: getDbPath() });
});

app.post('/meetings', (req, res) => {
  const { url, meetCode, title } = req.body || {};
  if (!url) {
    res.status(400).json({ error: 'url é obrigatório' });
    return;
  }

  const meeting = createMeeting({ meetCode, title, url });
  logger.meetingStarted(meeting);
  res.status(201).json({ meetingId: meeting.id, meeting });
});

app.post('/meetings/:id/end', (req, res) => {
  const meetingId = Number(req.params.id);
  const existing = getMeeting(meetingId);
  if (!existing) {
    res.status(404).json({ error: 'reunião não encontrada' });
    return;
  }

  const meeting = endMeeting(meetingId);
  logger.meetingEnded(meeting);
  res.json({ meeting });
});

app.get('/meetings', (_req, res) => {
  res.json({ meetings: listMeetings() });
});

app.get('/meetings/:id', (req, res) => {
  const meeting = getMeeting(Number(req.params.id));
  if (!meeting) {
    res.status(404).json({ error: 'reunião não encontrada' });
    return;
  }
  res.json({ meeting });
});

app.get('/meetings/:id/captions', (req, res) => {
  const meetingId = Number(req.params.id);
  const meeting = getMeeting(meetingId);
  if (!meeting) {
    res.status(404).json({ error: 'reunião não encontrada' });
    return;
  }

  res.json({
    meeting,
    captions: listCaptions(meetingId),
  });
});

app.post('/captions', (req, res) => {
  const { meetingId, sequence, speaker, text, isFinal } = req.body || {};

  if (!meetingId || sequence == null || !text) {
    res.status(400).json({ error: 'meetingId, sequence e text são obrigatórios' });
    return;
  }

  if (!getMeeting(Number(meetingId))) {
    res.status(404).json({ error: 'reunião não encontrada' });
    return;
  }

  const caption = insertCaption({
    meetingId: Number(meetingId),
    sequence: Number(sequence),
    speaker,
    text,
    isFinal: Boolean(isFinal),
  });

  logger.captionInserted({
    meetingId: Number(meetingId),
    sequence: Number(sequence),
    speaker,
    text,
    isFinal: Boolean(isFinal),
  });

  res.status(201).json({ caption });
});

app.patch('/captions/last', (req, res) => {
  const { meetingId, text, isFinal } = req.body || {};

  if (!meetingId || text == null) {
    res.status(400).json({ error: 'meetingId e text são obrigatórios' });
    return;
  }

  if (!getMeeting(Number(meetingId))) {
    res.status(404).json({ error: 'reunião não encontrada' });
    return;
  }

  const caption = updateLastCaption({
    meetingId: Number(meetingId),
    text,
    isFinal: Boolean(isFinal),
  });

  if (!caption) {
    res.status(404).json({ error: 'nenhuma legenda para atualizar' });
    return;
  }

  logger.captionUpdated({
    meetingId: Number(meetingId),
    text,
    isFinal: Boolean(isFinal),
  });

  res.json({ caption });
});

export { app };

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  app.listen(PORT, HOST, () => {
    console.log(`Meet Transcript server em http://${HOST}:${PORT}`);
    console.log(`Banco SQLite: ${getDbPath()}`);
  });
}
