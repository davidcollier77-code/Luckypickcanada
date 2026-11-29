import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, vi } from 'vitest';

expect.extend(matchers);

// React Testing Library only registers its own after-each cleanup when Vitest
// runs with `globals: true`. This project keeps globals off, so without this
// hook a rendered tree stays mounted after its test. A timer that a mounted
// component owns (the shared daily-reset countdown) then outlives the file and
// can fire after Vitest has torn the jsdom environment down, surfacing as an
// unhandled `window is not defined` error that fails the whole run.
afterEach(() => {
  cleanup();
});

// Mock getSql and other db/CF stuff so they don't break our pure function test
vi.mock('./app/lib/db-init', () => ({
  getSql: vi.fn(),
  initializeDatabase: vi.fn()
}));
vi.mock('./app/lib/kv-cache', () => ({
  cached: vi.fn(),
  cacheKey: vi.fn(),
  invalidate: vi.fn()
}));
vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: vi.fn()
}));
