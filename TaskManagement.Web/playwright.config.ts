import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL: process.env.TASK_MANAGEMENT_BASE_URL ?? 'http://127.0.0.1:5148',
    channel: process.env.TASK_MANAGEMENT_BROWSER ?? 'msedge',
    timezoneId: 'Etc/UTC',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
