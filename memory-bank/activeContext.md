# Active Context — Community Map starter stories (Spec 286)

**Updated:** 2026-12-09  
**Base:** main at 59853f61d92ad635ecbdce5c66071ff6b5e86c60 (PR #2146 merged).  
**Task branch:** fix/community-story-presentation  
**Spec Kit feature:** specs/286-community-story-presentation

## Current task

Polish the Community Map's 20 starter stories so the collection reads naturally: ordinary invented Canadian full names, distinct first-person accounts, no per-entry fiction/visitor badges, and one low-key explanation in the map introduction that the first entries are imagined starter stories while the community grows.

## Implemented

- Updated records 1–4 and 6–21 in public.lucky_stories with the new display names and first-person narratives.
- Kept ID 5 (David) and its original story text exactly unchanged.
- Kept the 21-record total, IDs, location strings, timestamps and approval flags.
- Updated the public story mapper to reveal the full name only for the fixed starter IDs; future visitor submissions continue to show only their first name.
- Updated province cards, recent activity and share metadata to match the new presentation.
- Added one unobtrusive starter-story explanation to the map introduction. The homepage, map artwork, province layout and interaction model remain untouched.

## Verified

- Neon read-back: 21 rows; 20 starter entries with full names and first-person stories; no old name suffixes or story prefixes remain.
- Creator record 5 remains exactly: Right now I'm feeling a little lucky that the site's coming together.
- All original locations, timestamps and approval flags are preserved.

## Verification still required

- Review the complete branch diff and current QA scope declaration.
- Local pre-submit scripts require a repository checkout, which is not mounted in this session.
- Node 26/pnpm-dependent Vitest, TypeScript and production build checks must be reported by GitHub CI; no Node-22 substitute is valid.
- Visual QA and the consolidated six-category report must be checked against the exact current PR head before owner review.
