import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);

/**
 * Sobe a API (banco descartável) e o front em portas próprias, 3334 e 4201, para não encostar no
 * que estiver rodando no desenvolvimento (3333 e 4200).
 */
export default defineConfig({
  testDir: './tests',
  // Os testes dividem o mesmo banco e o limite de logins por IP: um de cada vez.
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4201',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // PW_CHANNEL=msedge (ou chrome) usa o navegador já instalado, sem baixar o do Playwright.
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL },
    },
  ],
  webServer: [
    {
      command: 'npm run e2e:server --prefix ../backend',
      url: 'http://127.0.0.1:3334/api/health',
      env: { PORT: '3334' },
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command:
        'npm start --prefix ../frontend -- --port 4201 --proxy-config ../e2e/proxy.conf.json',
      url: 'http://localhost:4201',
      timeout: 180_000,
    },
  ],
});
