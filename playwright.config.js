import { defineConfig } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    headless: true,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node server/index.js',
    url: 'http://127.0.0.1:3847/health',
    reuseExistingServer: !process.env.CI,
    timeout: 15000,
  },
  projects: [
    {
      name: 'api',
      testMatch: /api.*\.spec\.js/,
    },
    {
      name: 'extension',
      testMatch: /extension.*\.spec\.js/,
    },
    {
      name: 'meet-real',
      testMatch: /meet-real\.spec\.js/,
      timeout: 120_000,
    },
  ],
});
