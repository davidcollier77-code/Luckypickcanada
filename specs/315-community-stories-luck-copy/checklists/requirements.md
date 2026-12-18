# Requirements Checklist: Community Stories first-name starters and wider luck copy

**Purpose**: Confirm the specification, plan and tasks are concise, measurable, implementation-ready and aligned with repository governance and preservation boundaries.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review; markers record requirements review only, not implementation status.

## Scope and preservation

- [x] Scope is limited to first-name-only public display for the twenty fixed starter IDs, one broader explanatory form paragraph, their tests, new Spec 315 artifacts, the feature pointer and Memory Bank facts.
- [x] All twenty fixed starter IDs (1-4 and 6-21) are named explicitly and starter provenance remains derived only from IDs, never names or story text.
- [x] `firstName`, `displayName`, `isStarterStory`, `isCreatorNote`, `province`, `provinceName`, `story`, `preview`, `createdAt` and `reactionCount` contracts are addressed, and both public name fields use the first-name-only value.
- [x] Creator note ID 5, its wording, attribution and `isCreatorNote` distinction are explicitly preserved.
- [x] Starter narratives, collection membership, map introduction disclosure and the absence of per-card fictional labels/badges are explicitly preserved.
- [x] Map artwork, layout, markers, cards, navigation, filters, reactions, pagination (three per province page), recent activity, share controls/payloads/canonical URLs and existing visual baselines are explicitly protected.
- [x] Historical Spec 286 artifacts are explicitly read-only and must not be overwritten; a new Spec 315 directory is required.

## Form copy and protection

- [x] The replacement paragraph must include every requested kind of lucky moment: kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences.
- [x] The paragraph must state that a story does not need to involve winning money or receiving a prize and must stay natural and consistent with the map introduction.
- [x] Form fields, all thirteen province/territory options, validation, name 40 and story 20-600 limits, hidden honeypot, Turnstile field, anti-spam and submission behaviour are explicitly preserved.
- [x] Form QA is required to run without a live Turnstile challenge or a real story submission.
- [x] No Privacy Policy, Terms, database, dependency, moderation workflow, search, category or paid-service work is included.

## Tests and verification

- [x] Mapper unit tests cover all twenty starter IDs returning first names only, visitor first-name-only rows, creator-note preservation, ID-based provenance and preserved share metadata.
- [x] Community Map Playwright tests cover first-name-only starter/visitor cards, creator-note attribution, starter/creator/visitor share descriptions and URLs, the one-time imagined-example disclosure, broader form copy, form QA and intact three-story pagination.
- [x] Verification names focused Vitest, TypeScript check, relevant Playwright specs across configured projects where available, Prettier on changed supported files, production build size below 495 MiB, pre-submit checks and complete diff review.
- [x] No scope blockers or unresolved clarifications remain.

## Notes

- The form QA uses the existing fixture and unconfigured-Turnstile fallback; no live challenge token or API POST is required.
- Existing visual baselines stay unchanged because no CSS, structure, artwork or layout is altered.
