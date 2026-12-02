# Technical Context

## Application stack

- **Framework:** Next.js 16.4.6 App Router, React 19.3.1 and TypeScript.
- **Runtime/tooling:** Node.js 26.x and pnpm 10.30.3, pinned through package.json.
- **Styling and motion:** Tailwind CSS 4, Motion for React, GSAP, Three.js and the existing Canvas 2D/WebGL rendering systems.
- **Database:** Neon PostgreSQL through @neondatabase/serverless.
- **Hosting/build:** Cloudflare Workers, built with the OpenNext Cloudflare adapter and deployed with the existing Wrangler configuration.
- **Cache:** OpenNext R2 incremental cache, D1 tag cache and the queue-backed cache integration configured in open-next.config.ts.
- **Payments and email:** Stripe Checkout and Resend.
- **Public-form protection:** Cloudflare Turnstile plus application validation, sanitization and rate limits.

## Testing and visual verification

- **Unit/component:** Vitest and Testing Library.
- **Browser:** Playwright Test with Chromium projects desktop, mobile-390 and mobile-412.
- **Accessibility:** @axe-core/playwright is integrated into the existing mobile accessibility suite for the documented routes.
- **Visual baselines:** Exactly three committed homepage baselines: desktop, mobile-390 and mobile-412 under tests/visual/__screenshots__/. They are not the same as opt-in evidence captures.
- **Capture policy:** CI screenshots, traces and videos are failure diagnostics uploaded as temporary workflow artifacts. Opt-in/manual screenshots are not production assets. Generated captures belong in ignored test-results/; curated evidence retained under artifacts/ must be intentional and referenced by its feature evidence record.
- **Visual QA:** The classifier determines whether browser checks apply; unknown or unclassified paths fail closed and keep Visual QA required. The Playwright tests and their three projects remain enabled.

## Architecture and data boundaries

- Next.js App Router provides the visitor experiences and server routes.
- Cloudflare Workers/OpenNext is the production platform; preserve the existing Wrangler and OpenNext configurations.
- Neon is the existing PostgreSQL provider. Do not migrate providers or alter production data without explicit authorization.
- Stripe processes payments for digital experiences; it does not sell lottery tickets or accept wagers.
- Resend delivers transactional gift/email messages.
- Treat credentials and secret values as opaque. Never put them in source, logs, reports, fixtures or Memory Bank files.

## Hard constraints

- **Production build output:** strictly below 495 MiB, as defined by AGENTS.md.
- Preserve the approved user interface, artwork, functionality, responsive behavior and safeguards unless an explicitly scoped task authorizes a change.
- Preserve all public/ application assets and committed Playwright baselines.
- .docs/ is a read-only reference library during normal tasks.
- AGENTS.md is the sole authoritative governance document; Memory Bank files provide context and must not duplicate or replace its rules.

## Repository evidence retention

- Keep committed images when they are public application assets, approved visual baselines or curated screenshots explicitly used by a Spec Kit evidence record.
- Generated raster captures under artifacts/ are ignored for new files. Manual or opt-in captures and reports that are not part of a feature's retained evidence should be written under ignored test-results/.
- Retain capture scripts, useful JSON performance measurements and concise evidence summaries; do not keep repeated intermediate frames merely because a capture script generated them.
- Deleting a file from the current tree does not remove its older Git objects. Repository history size must be assessed separately from current-tree file size.
