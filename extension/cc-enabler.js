/**
 * Tentativa best-effort de ativar legendas (CC) no Google Meet.
 * Sem dependências do Chrome — testável com jsdom.
 */
(function initCcEnabler(global) {
  const CC_BUTTON_LABELS = [
    /turn on captions/i,
    /ativar legendas/i,
    /legendas/i,
    /captions/i,
    /sous-titres/i,
    /untertitel/i,
    /leyendas/i,
    /字幕/,
  ];

  const CC_OFF_LABELS = [
    /turn off captions/i,
    /desativar legendas/i,
  ];

  function matchesCcLabel(label) {
    const value = (label || '').trim();
    if (!value) return false;
    if (CC_OFF_LABELS.some((pattern) => pattern.test(value))) return true;
    return CC_BUTTON_LABELS.some((pattern) => pattern.test(value));
  }

  function findCaptionsButton(root = document) {
    const candidates = [
      ...root.querySelectorAll('button[aria-label], [role="button"][aria-label]'),
      ...root.querySelectorAll('button[data-tooltip], [role="button"][data-tooltip]'),
    ];

    for (const el of candidates) {
      const label = el.getAttribute('aria-label') || el.getAttribute('data-tooltip') || '';
      if (matchesCcLabel(label)) return el;
    }

    return null;
  }

  function isPressed(button) {
    const pressed = button.getAttribute('aria-pressed');
    if (pressed === 'true') return true;
    if (pressed === 'false') return false;
    const label = (button.getAttribute('aria-label') || '').toLowerCase();
    return CC_OFF_LABELS.some((pattern) => pattern.test(label));
  }

  function tryEnable(root = document) {
    const button = findCaptionsButton(root);
    if (!button) return { clicked: false, reason: 'button_not_found' };
    if (isPressed(button)) return { clicked: false, reason: 'already_on' };

    button.click();
    return { clicked: true, reason: 'clicked' };
  }

  function tryDisable(root = document) {
    const button = findCaptionsButton(root);
    if (!button) return { clicked: false, reason: 'button_not_found' };
    if (!isPressed(button)) return { clicked: false, reason: 'already_off' };

    button.click();
    return { clicked: true, reason: 'clicked' };
  }

  function isCaptionsOn(root = document) {
    const button = findCaptionsButton(root);
    if (!button) return null;
    return isPressed(button);
  }

  global.MeetCcEnabler = {
    findCaptionsButton,
    tryEnable,
    tryDisable,
    isCaptionsOn,
    matchesCcLabel,
    isPressed,
  };
})(globalThis);
