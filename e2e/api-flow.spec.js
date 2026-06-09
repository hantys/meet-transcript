import { test, expect } from '@playwright/test';

const BASE = 'http://127.0.0.1:3847';

test.describe('API E2E', () => {
  test('servidor responde em /health', async ({ request }) => {
    const res = await request.get(`${BASE}/health`);
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.db).toBeTruthy();
  });

  test('fluxo completo: meeting → caption → patch → list', async ({ request }) => {
    const meetingRes = await request.post(`${BASE}/meetings`, {
      data: {
        url: 'https://meet.google.com/e2e-test-1',
        meetCode: 'e2e-test-1',
        title: 'E2E',
      },
    });
    expect(meetingRes.ok()).toBeTruthy();
    const { meetingId } = await meetingRes.json();
    expect(meetingId).toBeGreaterThan(0);

    const captionRes = await request.post(`${BASE}/captions`, {
      data: {
        meetingId,
        sequence: 0,
        speaker: 'E2E User',
        text: 'Primeira versão',
        isFinal: false,
      },
    });
    expect(captionRes.status()).toBe(201);

    const patchRes = await request.patch(`${BASE}/captions/last`, {
      data: {
        meetingId,
        text: 'Versão final',
        isFinal: true,
      },
    });
    expect(patchRes.ok()).toBeTruthy();

    const listRes = await request.get(`${BASE}/meetings/${meetingId}/captions`);
    expect(listRes.ok()).toBeTruthy();
    const { captions } = await listRes.json();
    expect(captions).toHaveLength(1);
    expect(captions[0].text).toBe('Versão final');
    expect(captions[0].is_final).toBe(1);

    const endRes = await request.post(`${BASE}/meetings/${meetingId}/end`, { data: {} });
    expect(endRes.ok()).toBeTruthy();
  });

  test('viewer estático carrega na raiz', async ({ page }) => {
    await page.goto(BASE);
    await expect(page.locator('body')).toBeVisible();
  });
});
