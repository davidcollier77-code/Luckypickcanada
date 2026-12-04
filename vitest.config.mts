import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    // The Creative Workbench's browser suite is a dedicated Playwright project
    // (`playwright.workbench.config.ts`, run only by its own explicit command).
    // Its files match Vitest's default include, so they are excluded here instead
    // of being collected as unit tests.
    exclude: ['tests/visual/**', 'tests/workbench/**', 'node_modules/**'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.mts'],
  },
})
