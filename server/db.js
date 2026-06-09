import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DATA_DIR = process.env.MEET_TRANSCRIPT_DATA_DIR
  || path.join(__dirname, 'data');

const DB_PATH = process.env.MEET_TRANSCRIPT_DB
  || path.join(DATA_DIR, 'meet-transcript.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS meetings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    meet_code   TEXT,
    title       TEXT,
    url         TEXT NOT NULL,
    started_at  TEXT DEFAULT (datetime('now')),
    ended_at    TEXT
  );

  CREATE TABLE IF NOT EXISTS captions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    meeting_id  INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    sequence    INTEGER NOT NULL,
    speaker     TEXT,
    text        TEXT NOT NULL,
    is_final    INTEGER DEFAULT 0,
    captured_at TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_captions_meeting ON captions(meeting_id, sequence);
`);

const stmts = {
  createMeeting: db.prepare(`
    INSERT INTO meetings (meet_code, title, url)
    VALUES (@meetCode, @title, @url)
  `),
  endMeeting: db.prepare(`
    UPDATE meetings SET ended_at = datetime('now') WHERE id = ?
  `),
  getMeeting: db.prepare('SELECT * FROM meetings WHERE id = ?'),
  listMeetings: db.prepare(`
    SELECT m.*, COUNT(c.id) AS caption_count
    FROM meetings m
    LEFT JOIN captions c ON c.meeting_id = m.id
    GROUP BY m.id
    ORDER BY m.started_at DESC
  `),
  insertCaption: db.prepare(`
    INSERT INTO captions (meeting_id, sequence, speaker, text, is_final)
    VALUES (@meetingId, @sequence, @speaker, @text, @isFinal)
  `),
  updateLastCaption: db.prepare(`
    UPDATE captions
    SET text = @text,
        is_final = @isFinal,
        updated_at = datetime('now')
    WHERE id = @id
  `),
  getLastCaption: db.prepare(`
    SELECT * FROM captions
    WHERE meeting_id = ?
    ORDER BY sequence DESC, id DESC
    LIMIT 1
  `),
  listCaptions: db.prepare(`
    SELECT * FROM captions
    WHERE meeting_id = ?
    ORDER BY sequence ASC, id ASC
  `),
};

export function getDbPath() {
  return DB_PATH;
}

export function createMeeting({ meetCode, title, url }) {
  const result = stmts.createMeeting.run({
    meetCode: meetCode || null,
    title: title || null,
    url,
  });
  return stmts.getMeeting.get(result.lastInsertRowid);
}

export function endMeeting(meetingId) {
  stmts.endMeeting.run(meetingId);
  return stmts.getMeeting.get(meetingId);
}

export function getMeeting(meetingId) {
  return stmts.getMeeting.get(meetingId);
}

export function listMeetings() {
  return stmts.listMeetings.all();
}

export function insertCaption({ meetingId, sequence, speaker, text, isFinal }) {
  const result = stmts.insertCaption.run({
    meetingId,
    sequence,
    speaker: speaker || null,
    text,
    isFinal: isFinal ? 1 : 0,
  });
  return db.prepare('SELECT * FROM captions WHERE id = ?').get(result.lastInsertRowid);
}

export function updateLastCaption({ meetingId, text, isFinal }) {
  const last = stmts.getLastCaption.get(meetingId);
  if (!last) return null;

  stmts.updateLastCaption.run({
    id: last.id,
    text,
    isFinal: isFinal ? 1 : 0,
  });
  return db.prepare('SELECT * FROM captions WHERE id = ?').get(last.id);
}

export function listCaptions(meetingId) {
  return stmts.listCaptions.all(meetingId);
}
