/**
 * Painel lateral de transcrição ao vivo — injetado na página do Meet.
 */
(function initSidePanel(global) {
  const PANEL_ID = 'meet-transcript-panel';

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildStatusText(status) {
    const parts = [];
    if (status.serverOnline === true) parts.push('Servidor online');
    else if (status.serverOnline === false) parts.push('Servidor offline');
    else parts.push('Verificando servidor…');

    if (status.capturing === false) parts.push('Captura pausada');
    else if (status.hasCaptionRegion) parts.push('Capturando');
    else parts.push('Ative as legendas (CC)');

    return parts.join(' · ');
  }

  function serverDotState(status) {
    if (status.serverOnline === true) return 'ok';
    if (status.serverOnline === false) return 'err';
    return 'warn';
  }

  function renderBlocks(lines) {
    if (!lines.length) {
      return '<p class="mt-transcript-empty">Aguardando legendas… Ative o CC no Meet se nada aparecer.</p>';
    }

    return lines
      .map((line) => {
        const liveAttr = line.isFinal ? '' : ' data-live="true"';
        const speaker = line.speaker
          ? `<div class="mt-speaker">${escapeHtml(line.speaker)}</div>`
          : '';
        return `<div class="mt-block"><div class="mt-text"${liveAttr}>${escapeHtml(line.text)}</div>${speaker}</div>`;
      })
      .join('');
  }

  function createPanel(handlers = {}) {
    const existing = document.getElementById(PANEL_ID);
    if (existing) return bindPanel(existing, handlers);

    const root = document.createElement('aside');
    root.id = PANEL_ID;
    root.setAttribute('aria-label', 'Meet Transcript');
    root.innerHTML = `
      <header class="mt-header">
        <div class="mt-header-top">
          <span class="mt-status-dot" data-state="warn"></span>
          <span class="mt-brand">Meet Transcript</span>
        </div>
        <div class="mt-status-line">Verificando servidor…</div>
      </header>
      <div class="mt-section-label">Transcrição ao vivo</div>
      <div class="mt-transcript" role="log" aria-live="polite"></div>
      <footer class="mt-toolbar">
        <button type="button" class="mt-btn" data-action="viewer" title="Abrir no app web">App web</button>
        <button type="button" class="mt-btn mt-btn--danger" data-action="stop" title="Parar captura">Parar</button>
      </footer>
    `;

    (document.body || document.documentElement).appendChild(root);
    return bindPanel(root, handlers);
  }

  function bindPanel(root, handlers) {
    const statusDot = root.querySelector('.mt-status-dot');
    const statusLine = root.querySelector('.mt-status-line');
    const transcriptEl = root.querySelector('.mt-transcript');
    const viewerBtn = root.querySelector('[data-action="viewer"]');
    const stopBtn = root.querySelector('[data-action="stop"]');

    let lines = [];
    let status = {
      serverOnline: null,
      capturing: true,
      hasCaptionRegion: false,
    };

    function setStatus(next) {
      status = { ...status, ...next };
      statusDot.setAttribute('data-state', serverDotState(status));
      statusLine.textContent = buildStatusText(status);
      stopBtn.textContent = status.capturing ? 'Parar' : 'Retomar';
      stopBtn.classList.toggle('mt-btn--primary', !status.capturing);
      stopBtn.classList.toggle('mt-btn--danger', status.capturing);
    }

    function setLines(nextLines) {
      lines = nextLines.map((line) => ({
        speaker: line.speaker || '',
        text: line.text || '',
        isFinal: line.isFinal !== false,
      }));
      transcriptEl.innerHTML = renderBlocks(lines);
      transcriptEl.scrollTop = transcriptEl.scrollHeight;
    }

    viewerBtn.addEventListener('click', () => {
      if (typeof handlers.onOpenViewer === 'function') handlers.onOpenViewer();
    });

    stopBtn.addEventListener('click', () => {
      if (status.capturing) {
        if (typeof handlers.onStop === 'function') handlers.onStop();
      } else if (typeof handlers.onResume === 'function') {
        handlers.onResume();
      }
    });

    setStatus(status);
    setLines(lines);

    return {
      root,
      setStatus,
      setLines,
      destroy() {
        root.remove();
      },
    };
  }

  global.MeetSidePanel = {
    PANEL_ID,
    createPanel,
    escapeHtml,
    buildStatusText,
    renderBlocks,
  };
})(globalThis);
