import fs from 'node:fs';
import path from 'node:path';

const PAGE_FILE = /^page\.(?:js|jsx|ts|tsx|mjs|cjs)$/;

/**
 * Lists every statically addressable route under an App Router directory.
 *
 * The Visual QA suite runs against `next dev`, which compiles a route the first
 * time it is requested and pushes a Fast Refresh reload to every connected page
 * while it does. When a second Playwright worker is on a page at that moment,
 * the reload can destroy the page's execution context: the test then fails and
 * passes on retry without any assertion being wrong. Warming the route graph
 * before the first test opens a page removes that class, because after warming
 * there is no first compile left to trigger the reload.
 *
 * The list is discovered rather than written down so a new page cannot be added
 * without being warmed. Route groups `(name)` shape layouts only and are folded
 * into their parent; dynamic segments `[param]` and private `_folders` have no
 * single address to warm and are skipped. Tests never open a dynamic route, and
 * the uncovered set is asserted in `__tests__/dev-route-graph.test.js`.
 */
export function discoverStaticRoutes(appDir: string): string[] {
  if (!fs.existsSync(appDir)) {
    throw new Error(`App Router directory not found: ${appDir}`);
  }

  const routes = new Set<string>();

  const walk = (directory: string, segments: string[]) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        // `[id]` and `(.)intercepted` have no single URL to warm, and `_folder`
        // is private to its parent layout rather than routable.
        if (entry.name.startsWith('[') || entry.name.startsWith('_')) continue;
        const next = entry.name.startsWith('(') ? segments : [...segments, entry.name];
        walk(path.join(directory, entry.name), next);
        continue;
      }

      if (PAGE_FILE.test(entry.name)) {
        routes.add(segments.length === 0 ? '/' : `/${segments.join('/')}`);
      }
    }
  };

  walk(appDir, []);
  return [...routes].sort();
}
