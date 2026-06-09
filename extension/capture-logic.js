/**
 * Máquina de estados da captura de legendas — lógica pura, sem Chrome APIs.
 */
(function initCaptureLogic(global) {
  function createCaptureState() {
    return {
      sequence: 0,
      lastSpeaker: null,
      lastText: '',
      lastChangeAt: 0,
      linesSaved: 0,
    };
  }

  function planCaptionUpdate(state, { speaker, text }, cleanText, now = Date.now()) {
    const normalizedSpeaker = speaker || 'Desconhecido';
    const normalizedText = cleanText(text);
    if (!normalizedText) return { type: 'noop' };

    if (normalizedText === state.lastText && normalizedSpeaker === state.lastSpeaker) {
      return { type: 'noop' };
    }

    const prevSpeaker = state.lastSpeaker;
    const prevText = state.lastText;

    if (prevText && normalizedSpeaker !== prevSpeaker) {
      return {
        type: 'speaker_change',
        finalize: { speaker: prevSpeaker, text: prevText, isFinal: true, isNewLine: false },
        newLine: {
          speaker: normalizedSpeaker,
          text: normalizedText,
          isFinal: false,
          isNewLine: true,
          sequence: state.sequence + 1,
        },
        nextState: {
          sequence: state.sequence + 1,
          lastSpeaker: normalizedSpeaker,
          lastText: normalizedText,
          lastChangeAt: now,
        },
      };
    }

    if (!prevText) {
      return {
        type: 'new_line',
        caption: {
          speaker: normalizedSpeaker,
          text: normalizedText,
          isFinal: false,
          isNewLine: true,
          sequence: state.sequence,
        },
        nextState: {
          lastSpeaker: normalizedSpeaker,
          lastText: normalizedText,
          lastChangeAt: now,
        },
      };
    }

    return {
      type: 'update',
      caption: {
        speaker: normalizedSpeaker,
        text: normalizedText,
        isFinal: false,
        isNewLine: false,
        sequence: state.sequence,
      },
      nextState: {
        lastSpeaker: normalizedSpeaker,
        lastText: normalizedText,
        lastChangeAt: now,
      },
    };
  }

  function applyCaptionPlan(state, plan) {
    if (plan.type === 'noop') return;
    if (plan.nextState) Object.assign(state, plan.nextState);
  }

  function shouldFinalizeCaption(state, stabilityMs, now = Date.now()) {
    if (!state.lastText) return false;
    return now - state.lastChangeAt >= stabilityMs;
  }

  global.MeetCaptureLogic = {
    createCaptureState,
    planCaptionUpdate,
    applyCaptionPlan,
    shouldFinalizeCaption,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
