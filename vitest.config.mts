import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// `app/lucky-reveal-popup.js` contains JSX but uses a `.js` extension, which
// Next.js compiles while Vite's Oxc transform parses it as plain JavaScript.
// Serve that one file under a virtual `.jsx` id so the component test can
// exercise the real popup without renaming application source.
const popupSourceFile = fileURLToPath(
  new URL('./app/lucky-reveal-popup.js', import.meta.url),
);
const popupJsxId = `${popupSourceFile}x`;

function appPopupJsxPlugin() {
  return {
    name: 'vitest-app-popup-jsx',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (!importer || !source.startsWith('.')) return null;
      const importerPath = importer.split('?')[0];
      const candidate = resolve(dirname(importerPath), source);
      if (
        candidate === popupSourceFile ||
        `${candidate}.js` === popupSourceFile
      ) {
        return popupJsxId;
      }
      return null;
    },
    load(id: string) {
      if (id === popupJsxId) return readFileSync(popupSourceFile, 'utf8');
      return null;
    },
  };
}

export default defineConfig({
  plugins: [appPopupJsxPlugin(), react()],
  test: {
    // The Creative Workbench's browser suite is a dedicated Playwright project
    // (`playwright.workbench.config.ts`, run only by its own explicit command).
    // Its files match Vitest's default include, so they are excluded here instead
    // of being collected as unit tests.
    exclude: ['tests/visual/**', 'tests/workbench/**', 'node_modules/**'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.mts'],
  },
});
