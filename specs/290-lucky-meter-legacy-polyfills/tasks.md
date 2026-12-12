# Tasks — Spec 290

- [x] T001 Rebuild production from the base commit; reproduce `2928-8ae291d6e5c705e1.js`.
- [x] T002 Locate the legacy signals in the chunk; identify module 7519 and its importer 83321.
- [x] T003 Confirm the effective browser target and native support for all reported methods.
- [x] T004 Replace only the polyfill module in `next.config.mjs`; add the empty module.
- [x] T005 Add `__tests__/legacy-polyfills-config.test.js` and run it.
- [x] T006 TypeScript check, production build, build-size measurement.
- [x] T007 Verify hydration, console, desktop and mobile-390 composition, arrival entry.
- [x] T008 Record three mobile Lighthouse runs before and after in `evidence.md`.
- [x] T009 Update Memory Bank context and progress.
- [ ] T010 Owner review of the open pull request and CI results.
- [x] T011 Keep `URL.canParse` in the replacement module after the Pullfrog review (finding 1).
- [x] T012 Limit the replacement pattern to Next.js's own module path (finding 2); update the guard.
- [x] T013 Rebuild and re-check the chunk, the polyfill markers and the build size.
