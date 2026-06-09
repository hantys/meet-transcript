import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'vm';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(__dirname, '..', '..', 'extension');

function loadSidePanel() {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
    url: 'https://meet.google.com/abc-defg-hij',
  });
  const { window } = dom;
  const code = readFileSync(path.join(EXTENSION_DIR, 'side-panel.js'), 'utf8');
  const ctx = vm.createContext({
    globalThis: window,
    window,
    document: window.document,
  });
  vm.runInContext(code, ctx, { filename: path.join(EXTENSION_DIR, 'side-panel.js') });
  return { api: window.MeetSidePanel, document: window.document, window };
}

describe('side-panel', () => {
  let document;

  afterEach(() => {
    document?.getElementById('meet-transcript-panel')?.remove();
  });

  it('monta painel com id fixo na página', () => {
    const { api, document: doc } = loadSidePanel();
    document = doc;
    const panel = api.createPanel({});
    assert.ok(document.getElementById(api.PANEL_ID));
    assert.equal(panel.root.id, api.PANEL_ID);
  });

  it('renderiza linhas com falante e texto escapado', () => {
    const { api } = loadSidePanel();
    const html = api.renderBlocks([
      { speaker: 'Ana', text: 'Olá <script>', isFinal: true },
    ]);
    assert.match(html, /Ana/);
    assert.match(html, /Olá &lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
  });

  it('estado vazio explica captura via legendas do Meet sem áudio', () => {
    const { api } = loadSidePanel();
    const html = api.renderBlocks([]);
    assert.match(html, /legendas do Meet/);
    assert.match(html, /sem gravação de áudio/);
  });

  it('mostra apenas Online ou Offline conforme o servidor', () => {
    const { api, document: doc } = loadSidePanel();
    document = doc;
    const panel = api.createPanel({});
    const dot = document.querySelector('.mt-status-dot');
    const line = document.querySelector('.mt-status-line');

    panel.setStatus({ serverOnline: true });
    assert.equal(dot.getAttribute('data-state'), 'ok');
    assert.equal(line.textContent, 'Online');

    panel.setStatus({ serverOnline: false });
    assert.equal(dot.getAttribute('data-state'), 'err');
    assert.equal(line.textContent, 'Offline');
  });

  it('não altera texto de status ao atualizar apenas captura', () => {
    const { api, document: doc } = loadSidePanel();
    document = doc;
    const panel = api.createPanel({});
    panel.setStatus({ serverOnline: true });

    const line = document.querySelector('.mt-status-line');
    panel.setStatus({ capturing: false });
    assert.equal(line.textContent, 'Online');
  });

  it('dispara callbacks de parar e abrir viewer', () => {
    const { api, document: doc } = loadSidePanel();
    document = doc;
    let stopped = false;
    let opened = false;
    api.createPanel({
      onStop: () => {
        stopped = true;
      },
      onOpenViewer: () => {
        opened = true;
      },
    });

    document.querySelector('[data-action="stop"]').click();
    document.querySelector('[data-action="viewer"]').click();

    assert.equal(stopped, true);
    assert.equal(opened, true);
  });

  it('auto-scroll ao adicionar linhas', () => {
    const { api, document: doc } = loadSidePanel();
    document = doc;
    const panel = api.createPanel({});
    const transcript = document.querySelector('.mt-transcript');
    Object.defineProperty(transcript, 'scrollHeight', { value: 500, configurable: true });
    transcript.scrollTop = 0;

    panel.setLines([
      { speaker: 'B', text: 'Primeira fala', isFinal: true },
      { speaker: 'B', text: 'Segunda fala ao vivo', isFinal: false },
    ]);

    assert.equal(transcript.scrollTop, 500);
  });
});
