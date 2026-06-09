import { readdirSync, statSync } from 'fs';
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
