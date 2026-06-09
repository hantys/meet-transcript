import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import request from 'supertest';

let tempDir;
let app;

before(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'meet-transcript-api-'));
  process.env.MEET_TRANSCRIPT_DATA_DIR = tempDir;
  process.env.MEET_TRANSCRIPT_DB = join(tempDir, 'test.db');
  const mod = await import('../index.js');
  app = mod.app;
});

after(() => {
  rmSync(tempDir, { recursive: true, force: true });
  delete process.env.MEET_TRANSCRIPT_DATA_DIR;
  delete process.env.MEET_TRANSCRIPT_DB;
});

describe('API routes', () => {
  it('GET /health retorna ok', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.ok(res.body.db);
  });

  it('GET /health com origem da extensão registra conexão no logger', async () => {
    const { logger } = await import('../logger.js');
    const lines = [];
    const originalWrite = logger.write;
    logger.write = (line) => lines.push(line);

    try {
      logger.reset();
      const res = await request(app)
        .get('/health')
        .set('Origin', 'chrome-extension://abcdefghijklmnop');
      assert.equal(res.status, 200);
      assert.equal(lines.length, 1);
      assert.match(lines[0], /extensão conectada/);
    } finally {
      logger.write = originalWrite;
      logger.reset();
    }
  });

  it('POST /meetings exige url', async () => {
    const res = await request(app).post('/meetings').send({});
    assert.equal(res.status, 400);
    assert.match(res.body.error, /url/);
  });

  it('POST /meetings cria reunião', async () => {
    const res = await request(app)
      .post('/meetings')
      .send({ url: 'https://meet.google.com/api-test-1', meetCode: 'api-test-1', title: 'API' });
    assert.equal(res.status, 201);
    assert.ok(res.body.meetingId);
    assert.equal(res.body.meeting.url, 'https://meet.google.com/api-test-1');
  });

  it('GET /meetings/:id retorna 404 para id inexistente', async () => {
    const res = await request(app).get('/meetings/999999');
    assert.equal(res.status, 404);
  });

  it('fluxo captions: POST + PATCH /captions/last', async () => {
    const meetingRes = await request(app)
      .post('/meetings')
      .send({ url: 'https://meet.google.com/cap-flow' });
    const meetingId = meetingRes.body.meetingId;

    const insertRes = await request(app)
      .post('/captions')
      .send({
        meetingId,
        sequence: 0,
        speaker: 'João',
        text: 'Rascunho',
        isFinal: false,
      });
    assert.equal(insertRes.status, 201);
    assert.equal(insertRes.body.caption.text, 'Rascunho');

    const patchRes = await request(app)
      .patch('/captions/last')
      .send({ meetingId, text: 'Texto final', isFinal: true });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.caption.text, 'Texto final');
    assert.equal(patchRes.body.caption.is_final, 1);

    const listRes = await request(app).get(`/meetings/${meetingId}/captions`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.captions.length, 1);
    assert.equal(listRes.body.captions[0].text, 'Texto final');
  });

  it('POST /captions retorna 400 sem campos obrigatórios', async () => {
    const res = await request(app).post('/captions').send({ meetingId: 1 });
    assert.equal(res.status, 400);
  });

  it('POST /meetings/:id/end encerra reunião', async () => {
    const meetingRes = await request(app)
      .post('/meetings')
      .send({ url: 'https://meet.google.com/end-flow' });
    const meetingId = meetingRes.body.meetingId;

    const endRes = await request(app).post(`/meetings/${meetingId}/end`).send({});
    assert.equal(endRes.status, 200);
    assert.ok(endRes.body.meeting.ended_at);
  });

  it('GET /meetings lista reuniões', async () => {
    await request(app).post('/meetings').send({ url: 'https://meet.google.com/list-1' });
    const res = await request(app).get('/meetings');
    assert.equal(res.status, 200);
    assert.ok(res.body.meetings.length >= 1);
  });

  it('GET /meetings/:id retorna reunião existente', async () => {
    const created = await request(app).post('/meetings').send({ url: 'https://meet.google.com/get-one' });
    const res = await request(app).get(`/meetings/${created.body.meetingId}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.meeting.url, 'https://meet.google.com/get-one');
  });

  it('POST /captions retorna 404 para reunião inexistente', async () => {
    const res = await request(app).post('/captions').send({
      meetingId: 999999,
      sequence: 0,
      text: 'x',
    });
    assert.equal(res.status, 404);
  });

  it('POST /meetings/:id/end retorna 404 para id inexistente', async () => {
    const res = await request(app).post('/meetings/999999/end').send({});
    assert.equal(res.status, 404);
  });

  it('CORS rejeita origem não permitida', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example');
    assert.equal(res.status, 200);
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });

  it('GET /meetings/:id/captions retorna 404 para reunião inexistente', async () => {
    const res = await request(app).get('/meetings/999999/captions');
    assert.equal(res.status, 404);
  });

  it('PATCH /captions/last retorna 400 sem campos obrigatórios', async () => {
    const res = await request(app).patch('/captions/last').send({});
    assert.equal(res.status, 400);
  });

  it('PATCH /captions/last retorna 404 sem legendas', async () => {
    const meetingRes = await request(app)
      .post('/meetings')
      .send({ url: 'https://meet.google.com/no-caps' });
    const res = await request(app)
      .patch('/captions/last')
      .send({ meetingId: meetingRes.body.meetingId, text: 'x', isFinal: true });
    assert.equal(res.status, 404);
  });
});
