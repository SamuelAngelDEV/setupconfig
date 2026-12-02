import { defineConfig, devices } from '@playwright/test'

// Offline demo test. Serves the production build (run `npm run build` first).
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', ...devices['Pixel 7'], browserName: 'chromium' },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
  },
})
