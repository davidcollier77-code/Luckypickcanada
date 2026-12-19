# Requirements Checklist: Community Stories consistent time filter, compact activity and concise form

**Purpose**: Confirm the specification, plan and tasks are concise, measurable, implementation-ready and aligned with repository governance and preservation boundaries.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review; markers record requirements review only, not implementation status.

## Scope and preservation

- [x] Scope is limited to the time-filter data path and cache policy, client timeframe consistency, compact Recent Canadian Activity entries, the submission form introduction and First name label, focused tests, Spec 321 artifacts, the feature pointer and Memory Bank facts.
- [x] Story preservation is explicit: no record, ID, first name, narrative, timestamp, province, approval, reaction count, starter provenance, creator note ID 5 or share metadata changes; no schema or submission contract changes.
- [x] Map artwork, Milky Way background, layout, navigation, existing controls, map introduction wording, per-card labels and existing visual baselines are explicitly protected.
- [x] No Turnstile, province option, story limit, honeypot or submission route change is included.
- [x] Historical Spec 286, 315 and other prior artifacts are read-only; only Spec 321 is created.

## Time filter and activity

- [x] Rolling 24-hour filtering is addressed at SQL, summary cache, client state and client rendering levels so older stories cannot reappear after refreshes or cached responses.
- [x] All-Time keeps the full published collection and the existing all-time total statistic and meaning.
- [x] Empty states, counts, markers, province feed and nationwide activity are required to agree with the selected timeframe.
- [x] The three-story page size and three-per-region activity limit (at most 39) are explicitly retained.
- [x] Compact activity entries require first name, short preview, relative date and clear full-story action; the section, all province groupings, all stories and the existing open-story interaction remain.
- [x] Accessibility (native button, visible focus, 44 px touch target) is required for activity entries.

## Form and tests

- [x] The shorter inclusive form paragraph keeps every requested lucky-moment kind and the prize clarification; only the visible intro paragraph changes.
- [x] The visible label changes to "First name" while `name="name"`, required validation and 40-character maximum stay unchanged.
- [x] Unit and Community Map Playwright coverage is required for filter consistency, stale cached/refresh responses, empty filtered results, pagination, activity limits and interaction, form contract and preservation.
- [x] Verification names focused Vitest, TypeScript check, relevant Playwright specs across configured projects where available, Prettier on changed supported files, production build size below 495 MiB, pre-submit checks and complete diff review.
- [x] No scope blockers or unresolved clarifications remain.

## Notes

- Live production database is not modified; browser QA uses local fixtures without a live Turnstile challenge or submission.
- Shared theme stylesheets are not changed, so existing visual baselines stay untouched.
