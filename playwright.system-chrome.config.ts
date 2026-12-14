import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * Local UI run when Playwright's bundled Chromium download times out.
 * Uses the installed Google Chrome channel instead.
 */
export default defineConfig({
  ...base,
  reporter: [['line'], ['html', { open: 'never' }]],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
      },
    },
  ],
})
