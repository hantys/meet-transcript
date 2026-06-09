import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'vm';
import { JSDOM } from 'jsdom';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(__dirname, '..', '..', 'extension');
const FIXTURES = path.join(__dirname, '..', 'fixtures', 'extension');

function loadCcEnabler(html, url = 'https://meet.google.com/abc-defg-hij') {
  const dom = new JSDOM(html, { url });
  const { window } = dom;
  const code = readFileSync(path.join(EXTENSION_DIR, 'cc-enabler.js'), 'utf8');
  const ctx = vm.createContext({
    globalThis: window,
    window,
    document: window.document,
  });
  vm.runInContext(code, ctx, { filename: path.join(EXTENSION_DIR, 'cc-enabler.js') });
  return { enabler: window.MeetCcEnabler, window, document: window.document };
}

describe('cc-enabler', () => {
  it('encontra botão de legendas por aria-label', () => {
    const html = readFileSync(path.join(FIXTURES, 'meet-toolbar-cc.html'), 'utf8');
    const { enabler } = loadCcEnabler(html);
    const button = enabler.findCaptionsButton();
    assert.ok(button);
    assert.match(button.getAttribute('aria-label'), /legendas/i);
  });

  it('clica no botão quando legendas estão desligadas', () => {
    const html = readFileSync(path.join(FIXTURES, 'meet-toolbar-cc.html'), 'utf8');
    const { enabler, window } = loadCcEnabler(html);
    let clicked = false;
    const button = enabler.findCaptionsButton();
    button.addEventListener('click', () => {
      clicked = true;
    });

    const result = enabler.tryEnable();
    assert.equal(result.clicked, true);
    assert.equal(clicked, true);
    assert.equal(enabler.isPressed(button), false);
    assert.ok(window);
  });

  it('não clica quando legendas já estão ativas', () => {
    const html = readFileSync(path.join(FIXTURES, 'meet-toolbar-cc-on.html'), 'utf8');
    const { enabler } = loadCcEnabler(html);
    const result = enabler.tryEnable();
    assert.equal(result.clicked, false);
    assert.equal(result.reason, 'already_on');
  });

  it('retorna button_not_found sem toolbar de CC', () => {
    const { enabler } = loadCcEnabler('<html><body></body></html>');
    const result = enabler.tryEnable();
    assert.equal(result.clicked, false);
    assert.equal(result.reason, 'button_not_found');
  });

  it('desativa legendas quando estão ligadas', () => {
    const html = readFileSync(path.join(FIXTURES, 'meet-toolbar-cc-on.html'), 'utf8');
    const { enabler, window } = loadCcEnabler(html);
    let clicked = false;
    const button = enabler.findCaptionsButton();
    button.addEventListener('click', () => {
      clicked = true;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', 'Ativar legendas');
    });

    const result = enabler.tryDisable();
    assert.equal(result.clicked, true);
    assert.equal(clicked, true);
    assert.equal(enabler.isCaptionsOn(), false);
    assert.ok(window);
  });

  it('não clica para desativar quando legendas já estão desligadas', () => {
    const html = readFileSync(path.join(FIXTURES, 'meet-toolbar-cc.html'), 'utf8');
    const { enabler } = loadCcEnabler(html);
    const result = enabler.tryDisable();
    assert.equal(result.clicked, false);
    assert.equal(result.reason, 'already_off');
  });
});
