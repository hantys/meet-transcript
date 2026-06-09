import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'vm';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(__dirname, '..', '..', 'extension');
const FIXTURES = path.join(__dirname, '..', 'fixtures', 'extension');

function loadCaptionHider(html, url = 'https://meet.google.com/abc-defg-hij') {
  const dom = new JSDOM(html, { url });
  const { window } = dom;
  const code = readFileSync(path.join(EXTENSION_DIR, 'caption-hider.js'), 'utf8');
  const ctx = vm.createContext({
    globalThis: window,
    window,
    document: window.document,
    MutationObserver: window.MutationObserver,
  });
  vm.runInContext(code, ctx, { filename: path.join(EXTENSION_DIR, 'caption-hider.js') });
  return { hider: window.MeetCaptionHider, document: window.document, window };
}

describe('caption-hider', () => {
  let document;
  let hider;

  afterEach(() => {
    hider?.stop();
    document?.getElementById('meet-transcript-panel')?.remove();
  });

  it('injeta CSS global para ocultar região jsname=tgaKEf', () => {
    const html = readFileSync(path.join(FIXTURES, 'captions-jsname.html'), 'utf8');
    ({ hider, document } = loadCaptionHider(html));

    hider.ensureStyles();
    assert.ok(document.getElementById(hider.STYLE_ID));
    assert.match(document.getElementById(hider.STYLE_ID).textContent, /tgaKEf/);
  });

  it('oculta container de legendas sem remover do DOM', () => {
    const html = readFileSync(path.join(FIXTURES, 'captions-jsname.html'), 'utf8');
    ({ hider, document } = loadCaptionHider(html));

    const region = document.querySelector('[jsname="tgaKEf"]');
    assert.ok(region);
    assert.equal(hider.hideElement(region), true);
    assert.ok(region.classList.contains(hider.HIDDEN_CLASS));
    assert.ok(region.querySelector('[data-message-text]'));
  });

  it('não oculta o painel da extensão', () => {
    const html = `
      <html><body>
        <aside id="meet-transcript-panel"><div>Transcrição</div></aside>
        <div jsname="tgaKEf"><span>legenda</span></div>
      </body></html>
    `;
    ({ hider, document } = loadCaptionHider(html));

    const panel = document.getElementById('meet-transcript-panel');
    assert.equal(hider.isCaptionContainer(panel), false);
    assert.equal(hider.hideElement(panel), false);
    assert.ok(!panel.classList.contains(hider.HIDDEN_CLASS));
  });

  it('start observa novos nós de legenda e os oculta', async () => {
    ({ hider, document } = loadCaptionHider('<html><body></body></html>'));

    hider.start();
    const region = document.createElement('div');
    region.setAttribute('jsname', 'tgaKEf');
    region.innerHTML = '<span data-message-text>Olá</span>';
    document.body.appendChild(region);

    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.ok(region.classList.contains(hider.HIDDEN_CLASS));
  });

  it('stop remove estilos e classes de ocultação', () => {
    const html = readFileSync(path.join(FIXTURES, 'captions-jsname.html'), 'utf8');
    ({ hider, document } = loadCaptionHider(html));

    hider.start();
    const region = document.querySelector('[jsname="tgaKEf"]');
    assert.ok(region.classList.contains(hider.HIDDEN_CLASS));

    hider.stop();
    assert.equal(document.getElementById(hider.STYLE_ID), null);
    assert.ok(!region.classList.contains(hider.HIDDEN_CLASS));
  });
});
