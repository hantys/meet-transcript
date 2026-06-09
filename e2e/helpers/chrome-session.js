import { chromium } from '@playwright/test';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const EXTENSION_PATH = path.join(__dirname, '..', '..', 'extension');

export function defaultChromeUserDataDir() {
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
  }
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'User Data');
  }
  return path.join(os.homedir(), '.config', 'google-chrome');
}

export function extractMeetCode(url) {
  const match = String(url).match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Abre sessão Chrome para testes com Meet real.
 *
 * Modos (por prioridade):
 * 1. PLAYWRIGHT_CDP_URL — conecta ao Chrome que você já abriu (sessão logada + extensões instaladas)
 * 2. CHROME_USER_DATA_DIR ou USE_CHROME_PROFILE=1 — perfil real (feche o Chrome antes)
 * 3. Perfil isolado .pw-meet-profile — CI / primeiro uso sem login
 */
export async function openChromeSession() {
  const cdpUrl = process.env.PLAYWRIGHT_CDP_URL;
  const useChromeProfile = process.env.USE_CHROME_PROFILE === '1'
    || Boolean(process.env.CHROME_USER_DATA_DIR);
  const userDataDir = process.env.CHROME_USER_DATA_DIR
    || (useChromeProfile ? defaultChromeUserDataDir() : null);
  const profile = process.env.CHROME_PROFILE || 'Default';

  if (cdpUrl) {
    const browser = await chromium.connectOverCDP(cdpUrl);
    const context = browser.contexts()[0];
    if (!context) {
      throw new Error(
        'Chrome via CDP sem contexto. Abra o Chrome com scripts/chrome-cdp.sh e tente de novo.',
      );
    }
    const page = context.pages().find((p) => !p.url().startsWith('chrome://')) || context.pages()[0];
    const activePage = page || await context.newPage();
    return {
      context,
      page: activePage,
      mode: 'cdp',
      close: async () => {
        browser.close();
      },
    };
  }

  if (userDataDir) {
    const context = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chrome',
      headless: false,
      args: [
        `--profile-directory=${profile}`,
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });
    const page = context.pages()[0] || await context.newPage();
    return {
      context,
      page,
      mode: 'profile',
      close: async () => context.close(),
    };
  }

  const fallbackDir = path.join(__dirname, '..', '.pw-meet-profile');
  const context = await chromium.launchPersistentContext(fallbackDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
    ],
  });
  const page = context.pages()[0] || await context.newPage();
  return {
    context,
    page,
    mode: 'isolated',
    close: async () => context.close(),
  };
}
