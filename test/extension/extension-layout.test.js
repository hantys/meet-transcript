import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const EXTENSION_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'extension');

function listEntries(dir, prefix = '') {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const fullPath = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    entries.push(rel);
    if (statSync(fullPath).isDirectory()) {
      entries.push(...listEntries(fullPath, rel));
    }
  }
  return entries;
}

describe('extension layout', () => {
  it('declara permissão em todos os sites para o menu do Chrome', () => {
    const manifest = JSON.parse(readFileSync(path.join(EXTENSION_DIR, 'manifest.json'), 'utf8'));
    assert.ok(
      manifest.host_permissions?.includes('<all_urls>'),
      'host_permissions deve incluir <all_urls>',
    );
  });

  it('injeta content scripts apenas no Meet', () => {
    const manifest = JSON.parse(readFileSync(path.join(EXTENSION_DIR, 'manifest.json'), 'utf8'));
    const matches = manifest.content_scripts?.flatMap((entry) => entry.matches || []) || [];
    assert.ok(matches.every((pattern) => pattern.includes('meet.google.com')));
    assert.ok(matches.some((pattern) => pattern.includes('meet.google.com')));
  });

  it('carrega runtime-messaging antes de content.js sem ocultador de legendas', () => {
    const manifest = JSON.parse(readFileSync(path.join(EXTENSION_DIR, 'manifest.json'), 'utf8'));
    const scripts = manifest.content_scripts?.flatMap((entry) => entry.js || []) || [];
    assert.ok(scripts.includes('runtime-messaging.js'));
    assert.equal(scripts.includes('caption-hider.js'), false);
    assert.ok(scripts.indexOf('runtime-messaging.js') < scripts.indexOf('content.js'));
  });

  it('não contém arquivos ou pastas com nome reservado pelo Chrome (_*)', () => {
    const reserved = listEntries(EXTENSION_DIR).filter((name) => {
      const base = name.split('/').pop();
      return base.startsWith('_');
    });
    assert.deepEqual(
      reserved,
      [],
      `Chrome não carrega extensões com nomes começando em _: ${reserved.join(', ')}`,
    );
  });
});
