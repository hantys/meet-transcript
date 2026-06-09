import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { toMarkdown } from '../export-format.js';

let tempDir;
let db;

before(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'meet-transcript-export-'));
  process.env.MEET_TRANSCRIPT_DATA_DIR = tempDir;
  process.env.MEET_TRANSCRIPT_DB = join(tempDir, 'test.db');
  db = await import('../db.js');
});

after(() => {
  rmSync(tempDir, { recursive: true, force: true });
  delete process.env.MEET_TRANSCRIPT_DATA_DIR;
  delete process.env.MEET_TRANSCRIPT_DB;
});

describe('export-format', () => {
  it('toMarkdown usa meet_code quando title ausente', () => {
    const meeting = {
      id: 2,
      meet_code: 'xyz-abcd-efg',
      title: null,
      url: 'https://meet.google.com/xyz-abcd-efg',
      started_at: '2026-01-01',
      ended_at: '2026-01-01 11:00:00',
    };
    const md = toMarkdown(meeting, []);
    assert.match(md, /^# xyz-abcd-efg/);
    assert.match(md, /\*\*Fim\*\*: 2026-01-01 11:00:00/);
  });

  it('toMarkdown usa id e travessão quando título e código estão ausentes', () => {
    const meeting = {
      id: 3,
      meet_code: null,
      title: null,
      url: 'https://meet.google.com/',
      started_at: '2026-01-01',
      ended_at: null,
    };
    const md = toMarkdown(meeting, []);
    assert.match(md, /^# Reunião #3/);
    assert.match(md, /\*\*Código\*\*: —/);
    assert.match(md, /\*\*Fim\*\*: —/);
  });

  it('toMarkdown formata reunião e legendas', () => {
    const meeting = {
      id: 1,
      meet_code: 'abc-defg-hij',
      title: 'Standup',
      url: 'https://meet.google.com/abc-defg-hij',
      started_at: '2026-01-01 10:00:00',
      ended_at: null,
    };
    const captions = [
      { speaker: 'João', text: 'Bom dia' },
      { speaker: null, text: 'Sem speaker' },
    ];
    const md = toMarkdown(meeting, captions);
    assert.match(md, /^# Standup/);
    assert.match(md, /abc-defg-hij/);
    assert.match(md, /## João/);
    assert.match(md, /Bom dia/);
    assert.match(md, /## Desconhecido/);
  });
});

describe('export CLI', () => {
  it('runExportCli lista reuniões quando sem --meeting', async () => {
    db.createMeeting({ url: 'https://meet.google.com/cli-list', title: 'CLI Test' });
    const { runExportCli } = await import('../export.js');
    const code = runExportCli(['node', 'export.js']);
    assert.equal(code, 0);
  });

  it('runExportCli retorna 1 para reunião inexistente', async () => {
    const { runExportCli } = await import('../export.js');
    const code = runExportCli(['node', 'export.js', '--meeting', '999999']);
    assert.equal(code, 1);
  });
});
