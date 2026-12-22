import { defineConfig, devices } from '@playwright/test';

// CHROMIUM : un Chromium déjà installé, quand celui de Playwright ne peut pas être téléchargé.
const chromium = process.env.CHROMIUM;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { locale: 'fr-FR' },
  projects: [
    // WebKit est le moteur de Safari, donc celui de l'iPhone.
    { name: 'iphone-webkit', use: devices['iPhone 13'] },
    {
      name: 'chromium',
      use: {
        ...devices['iPhone SE'],
        defaultBrowserType: 'chromium',
        ...(chromium ? { launchOptions: { executablePath: chromium } } : {}),
      },
    },
  ],
});
