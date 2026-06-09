import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let tempDir;
let db;

before(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'meet-transcript-db-'));
  process.env.MEET_TRANSCRIPT_DATA_DIR = tempDir;
  process.env.MEET_TRANSCRIPT_DB = join(tempDir, 'test.db');
  db = await import('../db.js');
});

after(() => {
  rmSync(tempDir, { recursive: true, force: true });
  delete process.env.MEET_TRANSCRIPT_DATA_DIR;
  delete process.env.MEET_TRANSCRIPT_DB;
});

describe('db', () => {
  it('createMeeting persiste e retorna reunião', () => {
    const meeting = db.createMeeting({
      meetCode: 'abc-defg-hij',
      title: 'Standup',
      url: 'https://meet.google.com/abc-defg-hij',
    });
    assert.ok(meeting.id);
    assert.equal(meeting.meet_code, 'abc-defg-hij');
    assert.equal(meeting.title, 'Standup');
    assert.ok(meeting.started_at);
    assert.equal(meeting.ended_at, null);
  });

  it('insertCaption e listCaptions mantêm ordem por sequence', () => {
    const meeting = db.createMeeting({ url: 'https://meet.google.com/xyz-abcd-efg' });
    db.insertCaption({
      meetingId: meeting.id,
      sequence: 0,
      speaker: 'João',
      text: 'Primeira fala',
      isFinal: true,
    });
    db.insertCaption({
      meetingId: meeting.id,
      sequence: 1,
      speaker: 'Maria',
      text: 'Segunda fala',
      isFinal: false,
    });

    const captions = db.listCaptions(meeting.id);
    assert.equal(captions.length, 2);
    assert.equal(captions[0].sequence, 0);
    assert.equal(captions[1].sequence, 1);
    assert.equal(captions[0].is_final, 1);
    assert.equal(captions[1].is_final, 0);
  });

  it('updateLastCaption atualiza última legenda da reunião', () => {
    const meeting = db.createMeeting({ url: 'https://meet.google.com/aaa-bbbb-ccc' });
    db.insertCaption({
      meetingId: meeting.id,
      sequence: 0,
      speaker: 'João',
      text: 'Rascunho',
      isFinal: false,
    });
    db.insertCaption({
      meetingId: meeting.id,
      sequence: 1,
      speaker: 'João',
      text: 'Outra linha',
      isFinal: false,
    });

    const updated = db.updateLastCaption({
      meetingId: meeting.id,
      text: 'Outra linha final',
      isFinal: true,
    });

    assert.ok(updated);
    assert.equal(updated.text, 'Outra linha final');
    assert.equal(updated.is_final, 1);
    assert.equal(updated.sequence, 1);
  });

  it('updateLastCaption retorna null sem legendas', () => {
    const meeting = db.createMeeting({ url: 'https://meet.google.com/empty-meet' });
    const result = db.updateLastCaption({
      meetingId: meeting.id,
      text: 'nada',
      isFinal: true,
    });
    assert.equal(result, null);
  });

  it('endMeeting define ended_at', () => {
    const meeting = db.createMeeting({ url: 'https://meet.google.com/end-test' });
    const ended = db.endMeeting(meeting.id);
    assert.ok(ended.ended_at);
  });

  it('listMeetings inclui caption_count', () => {
    const meeting = db.createMeeting({ url: 'https://meet.google.com/count-test' });
    db.insertCaption({
      meetingId: meeting.id,
      sequence: 0,
      speaker: 'A',
      text: 'linha',
      isFinal: true,
    });
    const meetings = db.listMeetings();
    const found = meetings.find((m) => m.id === meeting.id);
    assert.ok(found);
    assert.equal(Number(found.caption_count), 1);
  });
});
