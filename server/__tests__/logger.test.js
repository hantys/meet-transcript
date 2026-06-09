import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger, isExtensionRequest, truncate } from '../logger.js';

function mockReq(origin) {
  return {
    get(name) {
      if (name === 'origin') return origin;
      return undefined;
    },
  };
}

describe('logger', () => {
  let lines;
  let logger;

  beforeEach(() => {
    lines = [];
    logger = createLogger({ write: (line) => lines.push(line) });
  });

  it('truncate encurta textos longos', () => {
    assert.equal(truncate('abc', 10), 'abc');
    assert.equal(truncate('a'.repeat(20), 10), `${'a'.repeat(9)}…`);
  });

  it('isExtensionRequest detecta origem da extensão', () => {
    assert.equal(isExtensionRequest(mockReq('chrome-extension://abcd')), true);
    assert.equal(isExtensionRequest(mockReq('https://meet.google.com')), false);
    assert.equal(isExtensionRequest(mockReq(undefined)), false);
  });

  it('extensionConnected registra apenas na primeira conexão por origem', () => {
    const req = mockReq('chrome-extension://abcdefghijklmnop');

    logger.extensionConnected(req);
    logger.extensionConnected(req);

    assert.equal(lines.length, 1);
    assert.match(lines[0], /extensão conectada/);
    assert.match(lines[0], /abcdefgh/);
  });

  it('meetingStarted e meetingEnded registram eventos da reunião', () => {
    logger.meetingStarted({ id: 2, meet_code: 'abc-defg-hij', title: 'Daily' });
    logger.meetingEnded({ id: 2 });

    assert.match(lines[0], /reunião #2 iniciada \(abc-defg-hij\) — Daily/);
    assert.match(lines[1], /reunião #2 encerrada/);
  });

  it('captionInserted registra nova linha com falante', () => {
    logger.captionInserted({
      meetingId: 1,
      sequence: 0,
      speaker: 'Ana',
      text: 'Olá a todos',
      isFinal: false,
    });

    assert.match(lines[0], /#1 · seq 0 · Ana: Olá a todos/);
  });

  it('captionUpdated limita logs de rascunho por throttle', () => {
    logger.captionUpdated({ meetingId: 1, text: 'Rascunho 1', isFinal: false });
    logger.captionUpdated({ meetingId: 1, text: 'Rascunho 2', isFinal: false });
    logger.captionUpdated({ meetingId: 1, text: 'Final', isFinal: true });

    assert.equal(lines.length, 2);
    assert.match(lines[0], /↻ Rascunho 1/);
    assert.match(lines[1], /↻ Final \[final\]/);
  });
});
