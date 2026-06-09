import { test, expect, chromium } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = path.join(__dirname, '..', 'extension');
const MEET_URL = process.env.MEET_URL || 'https://meet.google.com/ywk-vaci-wdz';
const API_BASE = 'http://127.0.0.1:3847';

test.describe('Meet real @e2e', () => {
  test('captura em reunião real com extensão e servidor', async ({ request }) => {
    test.setTimeout(120_000);

    const health = await request.get(`${API_BASE}/health`);
    expect(health.ok()).toBeTruthy();

    const context = await chromium.launchPersistentContext(
      path.join(__dirname, '.pw-meet-profile'),
      {
        headless: false,
        args: [
          `--disable-extensions-except=${EXTENSION_PATH}`,
          `--load-extension=${EXTENSION_PATH}`,
        ],
      },
    );

    try {
      const page = await context.newPage();

      await page.goto(MEET_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });

      const title = await page.title();
      const url = page.url();
      const needsLogin = /accounts\.google\.com|signin|login/i.test(url)
        || await page.locator('input[type="email"], #identifierId').count() > 0;

      if (needsLogin) {
        test.info().annotations.push({
          type: 'blocked',
          description: 'Login Google necessário — faça login manualmente e reexecute com MEET_REAL=1',
        });
        await page.screenshot({ path: 'test-results/meet-real-login-required.png', fullPage: true });
        test.skip(true, 'Login Google necessário para entrar na reunião');
      }

      await page.waitForTimeout(5000);

      const preJoin = page.locator(
        'button:has-text("Use microphone and camera"), button:has-text("Usar microfone e câmera"), '
        + 'button:has-text("Continue without microphone and camera"), button:has-text("Continuar sem microfone e câmera")',
      );
      if (await preJoin.count() > 0) {
        await preJoin.first().click({ timeout: 15_000 }).catch(() => {});
        await page.waitForTimeout(5000);
      }

      const joinButtons = page.locator(
        'button:has-text("Participar"), button:has-text("Join now"), button:has-text("Join"), '
        + 'button:has-text("Entrar"), button:has-text("Ask to join"), button:has-text("Pedir para participar")',
      );
      if (await joinButtons.count() > 0) {
        await joinButtons.first().click({ timeout: 10_000 }).catch(() => {});
        await page.waitForTimeout(8000);
      }

      const inCall = /meet\.google\.com\/ywk-vaci-wdz/i.test(page.url());
      expect(inCall, `URL esperada da reunião, obtida: ${page.url()}`).toBeTruthy();

      await page.screenshot({ path: 'test-results/meet-real-in-call.png', fullPage: true });

      const meetCode = 'ywk-vaci-wdz';
      let saved = null;

      for (let i = 0; i < 18; i += 1) {
        const meetingsRes = await request.get(`${API_BASE}/meetings`);
        const meetings = (await meetingsRes.json()).meetings || [];
        saved = meetings.find((m) => m.meet_code === meetCode || m.url?.includes(meetCode));
        if (saved) break;
        await page.waitForTimeout(5000);
      }

      test.info().annotations.push({ type: 'pageTitle', description: title });
      test.info().annotations.push({ type: 'pageUrl', description: page.url() });
      test.info().annotations.push({
        type: 'serverMeeting',
        description: saved ? JSON.stringify(saved) : 'nenhuma sessão encontrada ainda',
      });

      expect(
        saved,
        'Extensão deveria criar sessão em POST /meetings ao abrir a URL da reunião',
      ).toBeTruthy();

      const captionsRes = await request.get(`${API_BASE}/meetings/${saved.id}/captions`);
      expect(captionsRes.ok()).toBeTruthy();

      const { captions } = await captionsRes.json();
      test.info().annotations.push({
        type: 'captions',
        description: `${captions.length} legenda(s) capturada(s)`,
      });

      if (captions.length === 0) {
        console.log('AVISO: sessão criada, mas sem legendas — ative CC no Meet e fale algo');
      }
    } finally {
      await context.close();
    }
  });
});
