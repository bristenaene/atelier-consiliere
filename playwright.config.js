// Teste UI (Playwright) pe un mediu pornit: staging în pipeline, sau local.
//   BASE_URL=http://localhost:3000 npm run test:ui
// Cu Chrome deja instalat nu mai trebuie descărcat browserul Playwright:
//   PLAYWRIGHT_CHANNEL=chrome npm run test:ui
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './ui-tests',
    timeout: 30_000,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
        channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'telefon', use: { ...devices['Pixel 7'] } }
    ]
});
