/**
 * Oculta a UI nativa de legendas do Meet mantendo o DOM ativo para captura.
 * Inspirado no comportamento da Tactiq: CC ligado, overlay invisível.
 */
(function initCaptionHider(global) {
  const STYLE_ID = 'meet-transcript-caption-hider';
  const HIDDEN_CLASS = 'meet-transcript-cc-hidden';
  const CAPTION_LABEL = /^(captions?|legendas?|sous-titres?|untertitel|leyendas?|字幕)$/i;

  const HIDE_CSS = `
    .${HIDDEN_CLASS},
    [jsname="tgaKEf"]:not(#${'meet-transcript-panel'}):not(#${'meet-transcript-panel'} *),
    [role="region"][aria-label*="egenda" i]:not(#${'meet-transcript-panel'}),
    [role="region"][aria-label*="aption" i]:not(#${'meet-transcript-panel'}) {
      position: fixed !important;
      width: 1px !important;
      height: 1px !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      clip-path: inset(50%) !important;
      white-space: nowrap !important;
      border: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      opacity: 0 !important;
      pointer-events: none !important;
      z-index: -1 !important;
      left: -9999px !important;
      top: auto !important;
      bottom: -9999px !important;
    }
  `;

  function isElement(el) {
    return Boolean(el && typeof el === 'object' && el.nodeType === 1);
  }

  function isOurPanel(el) {
    if (!isElement(el)) return false;
    return el.id === 'meet-transcript-panel' || Boolean(el.closest('#meet-transcript-panel'));
  }

  function isCaptionContainer(el) {
    if (!isElement(el) || isOurPanel(el)) return false;
    if (el.getAttribute('jsname') === 'tgaKEf') return true;

    const label = (el.getAttribute('aria-label') || '').trim();
    if (el.getAttribute('role') === 'region' && CAPTION_LABEL.test(label)) return true;

    return false;
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = HIDE_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function hideElement(el) {
    if (!isCaptionContainer(el)) return false;
    ensureStyles();
    el.classList.add(HIDDEN_CLASS);
    return true;
  }

  function findCaptionContainers(root = document) {
    const found = [];
    const seen = new Set();

    for (const el of root.querySelectorAll('[jsname="tgaKEf"], [role="region"][aria-label]')) {
      if (!isCaptionContainer(el) || seen.has(el)) continue;
      seen.add(el);
      found.push(el);
    }

    if (isElement(root) && isCaptionContainer(root) && !seen.has(root)) {
      found.push(root);
    }

    return found;
  }

  function hideAllKnown(root = document) {
    ensureStyles();
    let count = 0;
    for (const el of findCaptionContainers(root)) {
      if (hideElement(el)) count += 1;
    }
    return count;
  }

  let observer = null;

  function start() {
    ensureStyles();
    hideAllKnown();

    if (observer) return;

    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!isElement(node)) continue;
          hideAllKnown(node);
        }
      }
    });

    const target = document.body || document.documentElement;
    if (!target) return;

    observer.observe(target, { childList: true, subtree: true });
  }

  function stop() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    document.getElementById(STYLE_ID)?.remove();

    for (const el of document.querySelectorAll(`.${HIDDEN_CLASS}`)) {
      el.classList.remove(HIDDEN_CLASS);
    }
  }

  global.MeetCaptionHider = {
    STYLE_ID,
    HIDDEN_CLASS,
    ensureStyles,
    hideElement,
    hideAllKnown,
    findCaptionContainers,
    isCaptionContainer,
    start,
    stop,
  };
})(globalThis);
