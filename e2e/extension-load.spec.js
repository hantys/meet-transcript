import { test, expect, chromium } from '@playwright/test';
import path from 'path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = path.join(__dirname, '..', 'extension');
const FIXTURE_PATH = path.join(__dirname, '..', 'test', 'fixtures', 'extension', 'captions-jsname.html');

test.describe('Extension E2E', () => {
  test('extensão carrega sem erros de manifest', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: true,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    try {
      const page = await context.newPage();
      await page.goto('https://meet.google.com/abc-defg-hij');
      await page.waitForTimeout(500);
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('parser extrai legendas de fixture HTML', async () => {
    const html = readFileSync(FIXTURE_PATH, 'utf8');
    const context = await chromium.launchPersistentContext('', {
      headless: true,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    try {
      const page = await context.newPage();
      await page.setContent(html, { url: 'https://meet.google.com/abc-defg-hij' });
      await page.addScriptTag({ path: path.join(EXTENSION_PATH, 'caption-parser.js') });

      const rows = await page.evaluate(() => {
        const found = globalThis.MeetCaptionParser.findCaptionRegion();
        return globalThis.MeetCaptionParser.getCaptionRows(found.region);
      });

      expect(rows).toHaveLength(2);
      expect(rows[0].speaker).toBe('João Silva');
      expect(rows[0].text).toBe('Olá, boa tarde a todos.');
    } finally {
      await context.close();
    }
  });
});
