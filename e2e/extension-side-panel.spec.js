import { test, expect, chromium } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = path.join(__dirname, '..', 'extension');
const FIXTURES_PATH = path.join(__dirname, '..', 'test', 'fixtures', 'extension');
const CALL_URL = 'https://meet.google.com/abc-defg-hij';

const BOOTSTRAP_SCRIPTS = [
  { dir: FIXTURES_PATH, file: 'chrome-mock.js' },
  { dir: EXTENSION_PATH, file: 'caption-parser.js' },
  { dir: EXTENSION_PATH, file: 'capture-logic.js' },
  { dir: EXTENSION_PATH, file: 'cc-enabler.js' },
  { dir: EXTENSION_PATH, file: 'side-panel.js' },
  { dir: EXTENSION_PATH, file: 'runtime-messaging.js' },
  { dir: EXTENSION_PATH, file: 'content.js' },
];

async function openMeetCallPage(context) {
  const page = await context.newPage();
  await page.route(CALL_URL, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!DOCTYPE html><html><head><title>Meet call fixture</title></head><body></body></html>',
    });
  });
  await page.goto(CALL_URL, { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ path: path.join(EXTENSION_PATH, 'side-panel.css') });

  for (const { dir, file } of BOOTSTRAP_SCRIPTS) {
    await page.addScriptTag({ path: path.join(dir, file) });
  }

  return page;
}

test.describe('Side panel E2E', () => {
  test('painel lateral aparece ao entrar numa URL de call', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: true,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    try {
      const page = await openMeetCallPage(context);
      await page.waitForSelector('#meet-transcript-panel', { timeout: 10000 });

      const panel = page.locator('#meet-transcript-panel');
      await expect(panel).toBeVisible();
      await expect(panel.locator('.mt-brand')).toHaveText('Meet Transcript');
      await expect(panel.locator('.mt-section-label')).toHaveText('Transcrição ao vivo');
      await expect(panel.locator('[data-action="stop"]')).toBeVisible();
      await expect(panel.locator('[data-action="viewer"]')).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('legendas nativas do Meet permanecem visíveis e parseáveis', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: true,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    try {
      const page = await openMeetCallPage(context);
      await page.waitForSelector('#meet-transcript-panel', { timeout: 10000 });

      const fixture = readFileSync(
        path.join(FIXTURES_PATH, 'captions-jsname.html'),
        'utf8',
      );
      const bodyHtml = fixture.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] || '';
      await page.evaluate((html) => {
        document.body.insertAdjacentHTML('beforeend', html);
      }, bodyHtml);

      const region = page.locator('[jsname="tgaKEf"]');
      await expect(region).toHaveCount(1);
      await expect(region).toBeVisible();
      await expect(region).not.toHaveClass(/meet-transcript-cc-hidden/);
      await expect(page.locator('#meet-transcript-caption-hider')).toHaveCount(0);

      const rows = await page.evaluate(() => {
        const found = globalThis.MeetCaptionParser.findCaptionRegion();
        return globalThis.MeetCaptionParser.getCaptionRows(found.region);
      });
      expect(rows.length).toBeGreaterThan(0);
    } finally {
      await context.close();
    }
  });

  test('painel não aparece fora de URL de call', async () => {
    const context = await chromium.launchPersistentContext('', {
      headless: true,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    try {
      const page = await context.newPage();
      await page.route('https://meet.google.com/', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<!DOCTYPE html><html><body>home</body></html>',
        });
      });
      await page.goto('https://meet.google.com/', { waitUntil: 'domcontentloaded' });
      await page.addScriptTag({ path: path.join(FIXTURES_PATH, 'chrome-mock.js') });
      for (const file of ['caption-parser.js', 'capture-logic.js', 'cc-enabler.js', 'side-panel.js', 'runtime-messaging.js', 'content.js']) {
        await page.addScriptTag({ path: path.join(EXTENSION_PATH, file) });
      }
      await page.waitForTimeout(500);
      await expect(page.locator('#meet-transcript-panel')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});
