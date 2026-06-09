import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadExtensionModule } from './helpers.js';

const runtimeMessaging = loadExtensionModule('runtime-messaging.js', 'MeetRuntimeMessaging');

describe('runtime-messaging', () => {
  beforeEach(() => {
    runtimeMessaging.resetForTest();
  });

  it('envia mensagens pelo chrome.runtime', async () => {
    const chromeApi = {
      runtime: {
        sendMessage: async (payload) => ({ ok: true, echo: payload.type }),
      },
    };

    const response = await runtimeMessaging.sendMessage({ type: 'CHECK_SERVER' }, { chromeApi });
    assert.deepEqual(response, { ok: true, echo: 'CHECK_SERVER' });
    assert.equal(runtimeMessaging.isContextInvalidated(), false);
  });

  it('retorna null quando chrome.runtime não está disponível', async () => {
    const response = await runtimeMessaging.sendMessage({ type: 'CHECK_SERVER' }, { chromeApi: {} });
    assert.equal(response, null);
  });

  it('marca contexto invalidado e evita novos envios', async () => {
    let calls = 0;
    let invalidated = false;
    const chromeApi = {
      runtime: {
        sendMessage: async () => {
          calls += 1;
          throw new Error('Extension context invalidated.');
        },
      },
    };

    const response = await runtimeMessaging.sendMessage(
      { type: 'CHECK_SERVER' },
      {
        chromeApi,
        onContextInvalidated: () => {
          invalidated = true;
        },
      },
    );
    const secondResponse = await runtimeMessaging.sendMessage({ type: 'CHECK_SERVER' }, { chromeApi });

    assert.equal(response, null);
    assert.equal(secondResponse, null);
    assert.equal(invalidated, true);
    assert.equal(runtimeMessaging.isContextInvalidated(), true);
    assert.equal(calls, 1);
  });

  it('captura erro ao acessar chrome.runtime invalidado', async () => {
    let invalidated = false;
    const chromeApi = {};
    Object.defineProperty(chromeApi, 'runtime', {
      get() {
        throw new Error('Extension context invalidated.');
      },
    });

    const response = await runtimeMessaging.sendMessage(
      { type: 'CHECK_SERVER' },
      {
        chromeApi,
        onContextInvalidated: () => {
          invalidated = true;
        },
      },
    );

    assert.equal(response, null);
    assert.equal(invalidated, true);
    assert.equal(runtimeMessaging.isContextInvalidated(), true);
  });

  it('captura erro síncrono de chrome.runtime.sendMessage', async () => {
    let invalidated = false;
    const chromeApi = {
      runtime: {
        sendMessage: () => {
          throw new Error('Extension context invalidated.');
        },
      },
    };

    const response = await runtimeMessaging.sendMessage(
      { type: 'CHECK_SERVER' },
      {
        chromeApi,
        onContextInvalidated: () => {
          invalidated = true;
        },
      },
    );

    assert.equal(response, null);
    assert.equal(invalidated, true);
    assert.equal(runtimeMessaging.isContextInvalidated(), true);
  });
});
