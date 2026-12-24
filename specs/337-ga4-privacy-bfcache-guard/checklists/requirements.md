# Specification Quality Checklist: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-24
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details leak into the business-facing user stories
- [x] Focused on user value and repository trust/privacy needs
- [x] Written for technical and non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are verifiable against the requested outcomes
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No unresolved implementation ambiguity remains for planning

## Notes

- The specification records the confirmed live `__name` guard crash and click-navigation privacy leak. Review remediation corrected the earlier bfcache conclusion: masking only on `pageshow` left gtag's stored previous URL raw, and Next.js's restore `replaceState` emitted a delayed `page_view` leaking the reveal id in `dr`. The final design masks Stripe reveal paths at startup before hydration and analytics load, keeps the id recoverable in private history state, and was verified with a real-tag probe that waited past the GA4 batch window.
- Valid reviewer findings (masked-reveal reload recovery, percent-encoded prefix decoding, inline sanitizer inherited-key lookup, and the bfcache documentation overclaim) are fixed; the invalid Amazon Q launch-failure concern required no change.
- Google-side Realtime/DebugView confirmation is an owner-side check because no authorized read-only GA4 connection is available.
