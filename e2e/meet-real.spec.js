import { test, expect } from '@playwright/test';
import { openChromeSession, extractMeetCode } from './helpers/chrome-session.js';

const MEET_URL = process.env.MEET_URL || 'https://meet.google.com/ywk-vaci-wdz';
const API_BASE = 'http://127.0.0.1:3847';
const meetCode = extractMeetCode(MEET_URL);

test.describe('Meet real @e2e', () => {
  test('captura em reunião real com extensão e servidor', async ({ request }) => {
    test.skip(!meetCode, `MEET_URL inválida: ${MEET_URL}`);
    test.setTimeout(120_000);

    const health = await request.get(`${API_BASE}/health`);
    expect(health.ok()).toBeTruthy();

    const session = await openChromeSession();
    test.info().annotations.push({
      type: 'chromeMode',
      description: session.mode,
    });

    if (session.mode === 'isolated') {
      test.info().annotations.push({
        type: 'hint',
        description: 'Para usar sua sessão logada: scripts/chrome-cdp.sh + PLAYWRIGHT_CDP_URL=http://127.0.0.1:9222',
      });
    }

    try {
      const { page } = session;

      await page.goto(MEET_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });

      const title = await page.title();
      const url = page.url();
      const needsLogin = /accounts\.google\.com|signin|login/i.test(url)
        || await page.locator('input[type="email"], #identifierId').count() > 0;

      if (needsLogin) {
        test.info().annotations.push({
          type: 'blocked',
          description: 'Login Google necessário — use PLAYWRIGHT_CDP_URL com seu Chrome logado (ver e2e/README.md)',
        });
        await page.screenshot({ path: 'test-results/meet-real-login-required.png', fullPage: true });
        test.skip(true, 'Login Google necessário — conecte ao Chrome da sua sessão (e2e/README.md)');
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

      const inCall = new RegExp(`meet\\.google\\.com/${meetCode}`, 'i').test(page.url());
      expect(inCall, `URL esperada da reunião, obtida: ${page.url()}`).toBeTruthy();

      await page.screenshot({ path: 'test-results/meet-real-in-call.png', fullPage: true });

      if (session.mode === 'cdp') {
        const panel = page.locator('#meet-transcript-panel');
        await expect(panel, 'Painel lateral deveria estar visível na call').toBeVisible({ timeout: 15_000 });
      }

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
      await session.close();
    }
  });
});
