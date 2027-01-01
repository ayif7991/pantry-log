import { defineConfig, devices } from '@playwright/test';

// Two copies of the app: one with sync off, one with sync on against a fake
// Firebase. The Firebase variables are always set here, so a real project in
// .env.local or in your shell is never used.
const LOCAL = 'http://localhost:5191';
const SYNC = 'http://localhost:5192';

const server = (url: string, project: string) => ({
  command: `npx vite --config e2e/vite.config.ts --port ${new URL(url).port} --strictPort`,
  url,
  env: {
    E2E_NAME: project || 'local',
    VITE_FIREBASE_API_KEY: project,
    VITE_FIREBASE_AUTH_DOMAIN: project,
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_APP_ID: project,
  },
});

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'local', testIgnore: /sync\.spec/, use: { ...devices['Desktop Chrome'], baseURL: LOCAL } },
    { name: 'sync', testMatch: /sync\.spec/, use: { ...devices['Desktop Chrome'], baseURL: SYNC } },
    { name: 'phone', testMatch: /inventory\.spec/, use: { ...devices['Pixel 7'], baseURL: LOCAL } },
  ],
  webServer: [server(LOCAL, ''), server(SYNC, 'e2e-fake')],
});
