/**
 * Parser de legendas do Google Meet — sem dependências do Chrome.
 * Seletores resilientes: jsname, aria-label, aria-live.
 */
(function initCaptionParser(global) {
  const CAPTION_LABELS = /^(captions?|legendas?|sous-titres?|untertitel|leyendas?|字幕)$/i;
  const UI_CHROME_PATTERNS = [
    /seconds?\s+(left|remaining)/i,
    /\d+\s*seconds?\s+left/i,
    /returning to home/i,
    /voltando à tela inicial/i,
    /você está participando da chamada/i,
    /you are (now )?(in the (call|meeting)|joining)/i,
    /(microfone|microphone|câmera|camera)\s*\(/i,
    /your (microphone|camera) is/i,
    /seu (microfone|câmera) está/i,
    /was the first (person|one) to arrive/i,
    /primeira pessoa a chegar/i,
    /built-in\)/i,
    /(hand|mão) (is |está )?(raised|lowered|abaixada|levantada)/i,
    /do you want people to see and hear you/i,
    /quer que as pessoas vejam e ouçam você/i,
    /ir para o fim/i,
    /jump to bottom/i,
    /jump to most recent/i,
    /arrow_downward/i,
  ];

  function isElement(node) {
    return Boolean(node && typeof node === 'object' && node.nodeType === 1);
  }

  function looksLikeIconLigature(text) {
    const value = cleanText(text);
    if (!value) return true;
    return /^[a-z0-9_]+$/.test(value) && value.length < 40;
  }

  function looksLikeCaptionLine(text) {
    const value = cleanText(text);
    if (!value || value.length < 3) return false;
    if (looksLikeIconLigature(value)) return false;
    if (isUiChromeText(value)) return false;
    if (value.length < 20 && !/\s/.test(value)) return false;
    if (/\b[a-z]+_[a-z]+\b/.test(value)) return false;
    if (/Your meeting is safe|Copy link|Meeting details|Add people/i.test(value)) return false;
    return true;
  }

  function isUiChromeText(text) {
    const value = cleanText(text);
    if (!value) return true;
    if (value.length > 280) return true;
    return UI_CHROME_PATTERNS.some((pattern) => pattern.test(value));
  }

  function hasCaptionMarkers(node) {
    if (!isElement(node)) return false;
    const label = (node.getAttribute('aria-label') || '').trim();
    if (CAPTION_LABELS.test(label)) return true;
    if (node.getAttribute('jsname') === 'tgaKEf') return true;
    if (node.querySelector('[data-message-text], [data-self-name]')) return true;
    if ([...node.querySelectorAll('img')].some(isAvatarImg)) return true;
    return false;
  }

  function scoreCaptionRegion(node) {
    if (!isElement(node)) return 0;

    let score = 0;
    const label = (node.getAttribute('aria-label') || '').trim();
    if (CAPTION_LABELS.test(label)) score += 50;
    if (node.getAttribute('jsname') === 'tgaKEf') score += 40;
    if (node.querySelector('[data-message-text]')) score += 35;
    if (node.querySelector('[data-self-name]')) score += 25;
    if ([...node.querySelectorAll('img')].some(isAvatarImg)) score += 20;
    if (node.getAttribute('aria-live') === 'polite' && hasCaptionMarkers(node)) score += 10;

    const text = cleanText(node.textContent);
    if (text.length > 0 && text.length < 5000 && !isUiChromeText(text)) score += 10;

    if (isUiChromeText(text)) score -= 100;

    return score;
  }

  function findCaptionRegionViaLabel() {
    const labelled = document.querySelectorAll('[role="region"][aria-label], [aria-label]');
    for (const el of labelled) {
      const label = (el.getAttribute('aria-label') || '').trim();
      if (CAPTION_LABELS.test(label)) {
        return { region: el, how: `aria-label="${label}"` };
      }
    }
    return null;
  }

  function findCaptionRegionViaMessageText() {
    const first = document.querySelector('[data-message-text]');
    if (!first) return null;

    let container = first.parentElement;
    while (container && container !== document.body) {
      const count = container.querySelectorAll('[data-message-text]').length;
      if (count >= 1 && hasCaptionMarkers(container)) {
        return { region: container, how: 'data-message-text' };
      }
      container = container.parentElement;
    }

    return { region: first.parentElement || first, how: 'data-message-text' };
  }

  function findCaptionRegion() {
    const viaLabel = findCaptionRegionViaLabel();
    if (viaLabel) return viaLabel;

    const primary = document.querySelector('[jsname="tgaKEf"]');
    if (primary && hasCaptionMarkers(primary)) {
      return { region: primary, how: 'jsname=tgaKEf' };
    }

    const viaMessages = findCaptionRegionViaMessageText();
    if (viaMessages) return viaMessages;

    const labelled = document.querySelectorAll('[role="region"][aria-label], [aria-label]');
    for (const el of labelled) {
      const label = (el.getAttribute('aria-label') || '').trim();
      if (CAPTION_LABELS.test(label)) {
        return { region: el, how: `aria-label="${label}"` };
      }
    }

    const liveRegions = document.querySelectorAll('[aria-live="polite"]');
    let best = null;
    let bestScore = 0;
    for (const el of liveRegions) {
      if (!hasCaptionMarkers(el)) continue;
      const s = scoreCaptionRegion(el);
      if (s > bestScore) {
        bestScore = s;
        best = el;
      }
    }
    if (best && bestScore > 0) {
      return { region: best, how: 'aria-live=polite' };
    }

    return null;
  }

  function isAvatarImg(img) {
    if (!img || img.tagName !== 'IMG') return false;
    const src = img.getAttribute('src') || '';
    return src.includes('googleusercontent.com') || img.hasAttribute('data-iml');
  }

  function cleanText(value) {
    return (value || '').replace(/\s+/g, ' ').trim();
  }

  function rowSpeaker(row) {
    if (!isElement(row)) return 'Desconhecido';

    const imgs = [...row.querySelectorAll('img')].filter(isAvatarImg);
    if (imgs.length > 0) {
      const alt = cleanText(imgs[0].getAttribute('alt'));
      if (alt && !looksLikeIconLigature(alt) && !/^avatar$/i.test(alt)) return alt;
    }

    const self = row.querySelector('[data-self-name]');
    if (self) {
      const name = cleanText(self.getAttribute('data-self-name'));
      if (name) return name;
    }

    const spans = [...row.querySelectorAll('span')].filter((span) => {
      const t = cleanText(span.textContent);
      return t && !span.querySelector('img');
    });

    for (const span of spans) {
      const t = cleanText(span.textContent);
      if (!t || looksLikeIconLigature(t)) continue;
      if (t.length > 40) continue;
      return t;
    }

    return 'Desconhecido';
  }

  function rowText(row) {
    if (!isElement(row)) return '';

    const full = cleanText(row.textContent);
    if (!full) return '';

    const spans = [...row.querySelectorAll('span')].filter((span) => {
      const t = cleanText(span.textContent);
      return t && !span.querySelector('img');
    });

    let prefix = '';
    for (const span of spans) {
      const t = cleanText(span.textContent);
      if (t && !looksLikeIconLigature(t)) {
        prefix = t;
        break;
      }
    }

    let stripped = full;
    if (prefix && full.toLowerCase().startsWith(prefix.toLowerCase())) {
      stripped = full.slice(prefix.length).trim();
    }

    stripped = stripped
      .replace(/\s*arrow_downward\s*/gi, ' ')
      .replace(/\s*(ir para o fim|jump to bottom|jump to most recent)\s*$/i, '')
      .trim();

    return stripped;
  }

  function parseCaptionRow(row) {
    if (!isElement(row)) return null;

    const viaLive = rowText(row);
    const speaker = rowSpeaker(row);
    if (viaLive && looksLikeCaptionLine(viaLive)) {
      const parts = viaLive.split(':');
      if (parts.length >= 2 && parts[0].length < 60 && speaker === 'Desconhecido') {
        return {
          speaker: cleanText(parts[0]),
          text: cleanText(parts.slice(1).join(':')),
        };
      }
      return { speaker, text: viaLive };
    }

    const imgs = [...row.querySelectorAll('img')].filter(isAvatarImg);
    const spans = [...row.querySelectorAll('span')].filter((span) => {
      const t = cleanText(span.textContent);
      return t.length > 0 && !span.querySelector('img');
    });

    let parsedSpeaker = null;
    let text = cleanText(row.textContent);

    if (imgs.length > 0 && spans.length >= 2) {
      parsedSpeaker = cleanText(spans[0].textContent);
      text = cleanText(spans[spans.length - 1].textContent);
    } else if (spans.length >= 2) {
      parsedSpeaker = cleanText(spans[0].textContent);
      text = cleanText(spans.slice(1).map((s) => s.textContent).join(' '));
    } else {
      const parts = text.split(':');
      if (parts.length >= 2 && parts[0].length < 60) {
        parsedSpeaker = cleanText(parts[0]);
        text = cleanText(parts.slice(1).join(':'));
      }
    }

    if (!text) return null;

    return { speaker: parsedSpeaker || speaker || 'Desconhecido', text };
  }

  function getCaptionRows(region) {
    const rows = [];
    const seen = new Set();

    const messageNodes = [...region.querySelectorAll('[data-message-text]')];
    const rowElements = messageNodes.length > 0
      ? messageNodes
      : [...region.children].filter(isElement);

    for (const node of rowElements) {
      const key = node.outerHTML.slice(0, 120);
      if (seen.has(key)) continue;
      seen.add(key);

      const parsed = parseCaptionRow(node);
      if (!parsed || !parsed.text) continue;
      if (!looksLikeCaptionLine(parsed.text)) continue;
      if (parsed.speaker === 'Desconhecido' && parsed.text.length < 12) continue;
      rows.push(parsed);
    }

    if (rows.length === 0) {
      const fallback = rowText(region) || cleanText(region.textContent);
      if (fallback && looksLikeCaptionLine(fallback)) {
        rows.push({ speaker: rowSpeaker(region), text: fallback });
      }
    }

    return rows.filter((row) => row.text && looksLikeCaptionLine(row.text));
  }

  function extractMeetCode(url) {
    const match = (url || '').match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
    return match ? match[1].toLowerCase() : null;
  }

  function extractMeetingTitle() {
    const title = cleanText(document.title);
    if (title && !/^meet\s*-/i.test(title)) return title.replace(/\s*-\s*Google Meet$/i, '').trim();
    return null;
  }

  global.MeetCaptionParser = {
    STABILITY_MS: 2000,
    POLL_MS: 1000,
    REGION_RETRY_MS: 3000,
    findCaptionRegion,
    getCaptionRows,
    extractMeetCode,
    extractMeetingTitle,
    cleanText,
    isUiChromeText,
    hasCaptionMarkers,
    looksLikeCaptionLine,
    rowSpeaker,
    rowText,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
