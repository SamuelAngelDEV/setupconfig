import { defineConfig, devices } from '@playwright/test'

// Offline demo test. Serves the production build (run `npm run build` first).
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4174',
    ...devices['Pixel 7'],
    browserName: 'chromium',
    // The container ships a specific Chromium build; pin to it so a Playwright
    // package bump doesn't demand a browser download that the offline/limited
    // network can't do. SwiftShader gives the WebGL the 3D scene needs.
    launchOptions: {
      executablePath: process.env.PW_CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox'],
    },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
  },
})
