import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadExtensionModule } from './helpers.js';

const { createServerClient } = loadExtensionModule('server-client.js', 'MeetServerClient');

function mockFetch(responses) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    const key = `${options.method || 'GET'} ${url}`;
    const handler = responses[key];
    if (!handler) {
      return { ok: false, status: 404, json: async () => ({ error: 'not found' }) };
    }
    return handler(options);
  };
  return { fetchImpl, calls };
}

describe('server-client', () => {
  it('checkServer retorna online quando /health responde', async () => {
    const { fetchImpl } = mockFetch({
      'GET http://127.0.0.1:3847/health': async () => ({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, db: '/tmp/test.db' }),
      }),
    });
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);
    const result = await client.checkServer();
    assert.equal(result.online, true);
    assert.equal(result.db, '/tmp/test.db');
  });

  it('checkServer retorna offline em erro de rede', async () => {
    const fetchImpl = async () => {
      throw new Error('network');
    };
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);
    const result = await client.checkServer();
    assert.equal(result.online, false);
  });

  it('startMeeting envia POST /meetings', async () => {
    const { fetchImpl, calls } = mockFetch({
      'POST http://127.0.0.1:3847/meetings': async () => ({
        ok: true,
        status: 201,
        json: async () => ({ meetingId: 42 }),
      }),
    });
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);
    const meetingId = await client.startMeeting({
      url: 'https://meet.google.com/abc-defg-hij',
      meetCode: 'abc-defg-hij',
      title: 'Teste',
    });
    assert.equal(meetingId, 42);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].options.body), {
      url: 'https://meet.google.com/abc-defg-hij',
      meetCode: 'abc-defg-hij',
      title: 'Teste',
    });
  });

  it('saveCaptionLine e updateCaptionLine usam rotas corretas', async () => {
    const { fetchImpl, calls } = mockFetch({
      'POST http://127.0.0.1:3847/captions': async () => ({
        ok: true,
        status: 201,
        json: async () => ({ caption: { id: 1 } }),
      }),
      'PATCH http://127.0.0.1:3847/captions/last': async () => ({
        ok: true,
        status: 200,
        json: async () => ({ caption: { id: 1 } }),
      }),
    });
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);

    await client.saveCaptionLine({
      meetingId: 1,
      sequence: 0,
      speaker: 'João',
      text: 'Olá',
      isFinal: false,
    });
    await client.updateCaptionLine({ meetingId: 1, text: 'Olá mundo', isFinal: true });

    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/captions$/);
    assert.match(calls[1].url, /\/captions\/last$/);
  });

  it('endMeeting envia POST /meetings/:id/end', async () => {
    const { fetchImpl, calls } = mockFetch({
      'POST http://127.0.0.1:3847/meetings/7/end': async () => ({
        ok: true,
        status: 200,
        json: async () => ({ meeting: { id: 7 } }),
      }),
    });
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);
    await client.endMeeting(7);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/meetings\/7\/end$/);
  });

  it('propaga erro da API', async () => {
    const { fetchImpl } = mockFetch({
      'POST http://127.0.0.1:3847/meetings': async () => ({
        ok: false,
        status: 400,
        json: async () => ({ error: 'url é obrigatório' }),
      }),
    });
    const client = createServerClient('http://127.0.0.1:3847', fetchImpl);
    await assert.rejects(
      () => client.startMeeting({}),
      /url é obrigatório/,
    );
  });
});
