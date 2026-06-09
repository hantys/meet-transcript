import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { loadCaptionParser } from './helpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(__dirname, '..', 'fixtures', 'extension');

function loadFixture(name) {
  return readFileSync(path.join(FIXTURES, name), 'utf8');
}

describe('caption-parser', () => {
  it('findCaptionRegion retorna null sem região de legendas', () => {
    const { parser } = loadCaptionParser('<html><body><p>Sem legendas</p></body></html>');
    assert.equal(parser.findCaptionRegion(), null);
  });

  it('encontra região via jsname=tgaKEf', () => {
    const { parser, document } = loadCaptionParser(loadFixture('captions-jsname.html'));
    const found = parser.findCaptionRegion();
    assert.ok(found);
    assert.ok(['jsname=tgaKEf', 'data-message-text'].includes(found.how));
    assert.ok(found.region);
    assert.equal(found.region.getAttribute('jsname'), 'tgaKEf');
    assert.ok(document.querySelector('[jsname="tgaKEf"]'));
  });

  it('encontra região via aria-label localizado', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-aria-label.html'));
    const found = parser.findCaptionRegion();
    assert.ok(found);
    assert.match(found.how, /aria-label="Legendas"/);
  });

  it('extrai speaker e texto com avatar e spans', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-jsname.html'));
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].speaker, 'João Silva');
    assert.equal(rows[0].text, 'Olá, boa tarde a todos.');
    assert.equal(rows[1].speaker, 'Maria Santos');
    assert.equal(rows[1].text, 'Vamos começar a reunião.');
  });

  it('extrai speaker e texto no formato "Nome: texto"', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-colon-format.html'));
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].speaker, 'Ana Lima');
    assert.equal(rows[0].text, 'Esta é uma legenda sem spans separados.');
  });

  it('extractMeetCode retorna código da URL', () => {
    const { parser } = loadCaptionParser('<html><body></body></html>');
    assert.equal(
      parser.extractMeetCode('https://meet.google.com/abc-defg-hij'),
      'abc-defg-hij',
    );
    assert.equal(parser.extractMeetCode('https://example.com'), null);
  });

  it('extractMeetingTitle remove sufixo do Google Meet', () => {
    const { parser, document } = loadCaptionParser('<html><head><title>Standup - Google Meet</title></head><body></body></html>');
    document.title = 'Standup - Google Meet';
    assert.equal(parser.extractMeetingTitle(), 'Standup');
  });

  it('cleanText normaliza espaços', () => {
    const { parser } = loadCaptionParser('<html><body></body></html>');
    assert.equal(parser.cleanText('  olá   mundo  '), 'olá mundo');
  });

  it('ignora aria-live de UI e prioriza painel de legendas', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-ui-chrome.html'));
    const found = parser.findCaptionRegion();
    assert.ok(found);
    assert.notEqual(found.how, 'aria-live=polite');
    const rows = parser.getCaptionRows(found.region);
    assert.equal(rows[0].text, 'Esta é a fala real da reunião.');
    assert.equal(parser.isUiChromeText('50 seconds left'), true);
  });

  it('não usa aria-live genérico sem marcadores de legenda', () => {
    const html = '<html><body><div aria-live="polite">Contagem regressiva 30 segundos</div></body></html>';
    const { parser } = loadCaptionParser(html);
    assert.equal(parser.findCaptionRegion(), null);
  });

  it('usa aria-live quando a região tem marcador de legenda', () => {
    const html = `
      <html><body>
        <div aria-live="polite">
          <img src="https://lh3.googleusercontent.com/a/avatar" alt="Marina" />
          Esta é uma legenda real vinda de região live.
        </div>
      </body></html>
    `;
    const { parser } = loadCaptionParser(html);
    const found = parser.findCaptionRegion();
    assert.ok(found);
    assert.equal(found.how, 'aria-live=polite');

    const rows = parser.getCaptionRows(found.region);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].speaker, 'Marina');
    assert.equal(rows[0].text, 'Esta é uma legenda real vinda de região live.');
  });

  it('extractMeetingTitle retorna null para título padrão do Meet', () => {
    const { parser, document } = loadCaptionParser('<html><head><title>Meet - abc-defg-hij</title></head><body></body></html>');
    document.title = 'Meet - abc-defg-hij';
    assert.equal(parser.extractMeetingTitle(), null);
  });

  it('parseia linhas com spans sem avatar', () => {
    const html = `<html><body><div jsname="tgaKEf"><div><span>Luiza</span><span>Sem imagem</span></div></div></body></html>`;
    const { parser } = loadCaptionParser(html);
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows[0].speaker, 'Luiza');
    assert.equal(rows[0].text, 'Sem imagem');
  });

  it('usa data-self-name como speaker quando disponível', () => {
    const html = `
      <html><body>
        <div jsname="tgaKEf">
          <div>
            <span data-self-name="Pedro"></span>
            <span>Texto capturado do layout com atributo de speaker.</span>
          </div>
        </div>
      </body></html>
    `;
    const { parser } = loadCaptionParser(html);
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows[0].speaker, 'Pedro');
    assert.equal(rows[0].text, 'Texto capturado do layout com atributo de speaker.');
  });

  it('ignora alt genérico de avatar e usa span como speaker', () => {
    const html = `
      <html><body>
        <div jsname="tgaKEf">
          <div>
            <img src="https://lh3.googleusercontent.com/a/avatar" alt="Avatar" />
            <span>Rafa</span>
            <span>Texto capturado mesmo com alt genérico no avatar.</span>
          </div>
        </div>
      </body></html>
    `;
    const { parser } = loadCaptionParser(html);
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows[0].speaker, 'Rafa');
    assert.equal(rows[0].text, 'Texto capturado mesmo com alt genérico no avatar.');
  });

  it('usa fallback quando região tem apenas texto', () => {
    const html = '<html><body><div jsname="tgaKEf">Texto sem estrutura</div></body></html>';
    const { parser } = loadCaptionParser(html);
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows[0].speaker, 'Desconhecido');
    assert.equal(rows[0].text, 'Texto sem estrutura');
  });

  it('ignora linhas curtas sem speaker e remove duplicadas', () => {
    const html = `
      <html><body>
        <div jsname="tgaKEf">
          <div>oi gente</div>
          <div><span>Ana</span><span>Esta fala deve aparecer apenas uma vez.</span></div>
          <div><span>Ana</span><span>Esta fala deve aparecer apenas uma vez.</span></div>
        </div>
      </body></html>
    `;
    const { parser } = loadCaptionParser(html);
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].speaker, 'Ana');
    assert.equal(rows[0].text, 'Esta fala deve aparecer apenas uma vez.');
  });

  it('extrai legenda ao vivo do layout Meet 2026 sem avatar', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-2026-live.html'));
    const found = parser.findCaptionRegion();
    assert.ok(found);
    assert.match(found.how, /aria-label="Legendas"/);

    const rows = parser.getCaptionRows(found.region);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].speaker, 'Pedro Fausto');
    assert.equal(rows[0].text, 'Make a massive improvement in the product today.');
  });

  it('ignora chrome "Ir para o fim" na região de legendas', () => {
    const { parser } = loadCaptionParser(loadFixture('captions-2026-live.html'));
    const { region } = parser.findCaptionRegion();
    const rows = parser.getCaptionRows(region);
    assert.doesNotMatch(rows[0].text, /ir para o fim/i);
    assert.doesNotMatch(rows[0].text, /arrow_downward/i);
  });
});
