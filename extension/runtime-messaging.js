/**
 * Envio seguro de mensagens para o background da extensão.
 * Páginas abertas antes de um reload da extensão podem ficar com o contexto invalidado.
 */
(function initRuntimeMessaging(global) {
  let contextInvalidated = false;
  const INVALIDATED_CONTEXT = /Extension context invalidated|context invalidated/i;

  function isContextInvalidatedError(error) {
    const message = error?.message || String(error || '');
    return INVALIDATED_CONTEXT.test(message);
  }

  async function sendMessage(payload, options = {}) {
    if (contextInvalidated) return null;

    try {
      const chromeApi = options.chromeApi || global.chrome;
      const runtime = chromeApi?.runtime;
      if (!runtime?.sendMessage) return null;

      return await runtime.sendMessage(payload);
    } catch (error) {
      if (isContextInvalidatedError(error)) {
        contextInvalidated = true;
        options.onContextInvalidated?.(error);
      }
      return null;
    }
  }

  function isContextInvalidated() {
    return contextInvalidated;
  }

  function resetForTest() {
    contextInvalidated = false;
  }

  global.MeetRuntimeMessaging = {
    sendMessage,
    isContextInvalidated,
    isContextInvalidatedError,
    resetForTest,
  };
})(globalThis);
