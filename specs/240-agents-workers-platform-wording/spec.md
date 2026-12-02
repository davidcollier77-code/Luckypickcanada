# Feature Specification: Name the Real Production Platform in Agent Governance

**Feature Branch**: `freebuff/79d97c8c051f4edad056a7f3-governance-workers-platform`

**Created**: 2026-11-29

**Status**: Implemented — verification recorded in `tasks.md` and the pull request

**Input**: User description: "Start the approved AGENTS.md Pages-versus-Workers wording change as the dedicated governance PR."

## Problem Statement

`AGENTS.md` tells every agent that **Cloudflare Pages** is the production platform, in two
places: the shared project-and-platform statement, and the Freebuff implementation rule. Both
now describe a platform the repository does not use.

The deployment evidence says otherwise:

- `.github/workflows/deploy-open-next.yml` deploys with
  `pnpm exec wrangler deploy --config ./wrangler.jsonc`.
- `package.json`'s `deploy` script is `opennextjs-cloudflare build && opennextjs-cloudflare deploy`.
- `wrangler.jsonc` names `.open-next/worker.js` as `main`, binds `.open-next/assets` to the
  `ASSETS` binding, and attaches `luckypickcanada.ca` and `www.luckypickcanada.ca` as custom
  domains on that Worker.
- No workflow, script or configuration runs a Pages build or a Pages deployment.

Governance wording that names the wrong platform is not cosmetic: it invites an agent to add a
Pages configuration, to look for a Pages build image, or to reason about Pages limits that do
not apply. The Memory Bank repeats the same error, so the governance authority and the project
context agree with each other and disagree with the repository.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Governance names the platform the repository actually deploys (Priority: P1)

As the repository owner, I need `AGENTS.md` to say that the production platform is Cloudflare
Workers, deployed through the existing OpenNext adapter and Wrangler configuration, so an agent
reading it plans against the real deployment.

**Why this priority**: `AGENTS.md` is the governance authority for every agent in this
repository. A wrong platform statement propagates into task scope, verification plans and
review decisions, and the evidence for the correct answer is already committed.

**Independent Test**: Compare the two statements with the deploy workflow, the `deploy` script
and `wrangler.jsonc`; then run the governance tests, which enforce the document's structure,
required wording and 200-line limit.

**Acceptance Scenarios**:

1. **Given** `AGENTS.md`, **When** the project-and-platform statement is read, **Then** it names
   Cloudflare Workers with the OpenNext adapter and the existing Wrangler configuration, and the
   neighbouring "Preserve the existing configurations and workflows" requirement is unchanged.
2. **Given** the Freebuff implementation section, **When** its platform rule is read, **Then**
   it names Cloudflare Workers with the existing OpenNext adapter and Wrangler configuration and
   keeps the existing "avoid unnecessary platform changes or paid infrastructure" warning.
3. **Given** the whole document, **When** it is read, **Then** it contains no remaining
   Cloudflare Pages statement and stays within 200 lines.

### User Story 2 — Memory Bank no longer contradicts governance (Priority: P1)

As the repository owner, I need the Memory Bank's platform facts to match the corrected
governance, so a future task cannot cite a contradiction as a reason to add Pages
configuration.

**Why this priority**: `AGENTS.md` requires a Memory Bank health check at task start. Leaving
three stale Pages statements would guarantee that the next agent reads a direct contradiction.

**Independent Test**: Search the four core Memory Bank files for Pages statements and confirm
only historical records (spec directories) still mention Pages.

**Acceptance Scenarios**:

1. **Given** `memory-bank/projectBrief.md` and `memory-bank/techContext.md`, **When** their
   platform facts are read, **Then** they name Cloudflare Workers deployed through OpenNext and
   Wrangler, and the "no hosting migration" boundary is preserved.
2. **Given** historical `specs/` records, **When** they are read, **Then** they are unchanged:
   they describe what was true when written.

### User Story 3 — The change is a dedicated governance PR and alters nothing else (Priority: P1)

As the repository owner, I need this wording change isolated in its own governance PR with the
protection gate satisfied, so an unrelated change cannot ride along with a governance edit.

**Why this priority**: The repository's `agents_md_protection.py` classifier fails closed and
only accepts `AGENTS.md` alongside governance support files, Spec Kit records, artifacts and
Memory Bank files. A mixed PR is refused by design.

**Independent Test**: Run the classifier against the actual changed-path set and against an
unrelated-path fixture; confirm it classifies this PR as dedicated and refuses the mixed case.

**Acceptance Scenarios**:

1. **Given** this PR's changed paths, **When** the classifier runs, **Then** it reports a
   dedicated governance change with no offending path.
2. **Given** the same set plus an application file, **When** the classifier runs, **Then** it
   fails and names that file.

## Edge Cases

- **A test that pins the old wording.** None exists: the governance suite pins the required
  sentences, the section structure, the 200-line limit and the protection workflow, not the
  platform sentence. Verified by search before editing.
- **Line limit.** The document is 184 lines; both edits replace one line with one line, so the
  limit is unaffected.
- **Other platform documentation and source comments.** `docs/`, `.freebuff/` and the workflows
  contain no Pages statement. Four live references sit outside this PR's approved scope and are
  named here rather than omitted: `.specify/memory/constitution.md` ("deployed on Cloudflare
  Pages/Workers using OpenNext"), `.amazonq/rules/memory-bank/tech.md` ("Cloudflare
  Pages/Workers — primary hosting platform"), `.amazonq/rules/memory-bank/structure.md` (labels
  `wrangler.jsonc` a "Cloudflare Workers/Pages configuration") and the
  `components/LuckyGenerator.tsx` header comment ("Deployed on Cloudflare Pages (Next.js +
  Tailwind)").
- **Recorded follow-up (not this PR).** Correcting those four references is a separate task:
  the constitution is protected governance that needs its own authorization, `.amazonq/` is
  outside the nine paths this PR declares, and the component is application source this
  scope-limited PR must not edit. They are named so this inventory is complete, and left
  unchanged so this PR stays a single dedicated governance change. The remaining references are
  historical `specs/` records, which describe what was true when written, and the two Memory
  Bank files this feature corrects.
- **The protected-file gate.** `AGENTS.md` is protected by `CODEOWNERS`, the
  `protected-files.yml` workflow and the Agent MD protection classifier. All three still apply;
  the change does not touch any of them.
- **Governance digest.** The automated report emits `/approve-governance <digest>` for the
  owner. It is bound to the head SHA and description, so this PR does not edit either after
  submission.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The shared project-and-platform statement MUST name Cloudflare Workers, deployed
  through the OpenNext adapter and the existing Wrangler configuration, and MUST keep the
  existing source-control, preservation and production-URL requirements unchanged.
- **FR-002**: The Freebuff implementation platform rule MUST name Cloudflare Workers with the
  existing OpenNext adapter and Wrangler configuration, and MUST keep the existing
  "avoid unnecessary platform changes or paid infrastructure" requirement.
- **FR-003**: `AGENTS.md` MUST contain no Cloudflare Pages statement afterwards and MUST remain
  within its enforced 200-line limit.
- **FR-004**: No other `AGENTS.md` requirement, section, classification label, workflow,
  checker, test, threshold or dependency may change.
- **FR-005**: The Memory Bank platform facts in `projectBrief.md` and `techContext.md` MUST
  match the corrected governance, and the "no hosting migration in unrelated work" boundary
  MUST survive.
- **FR-006**: Historical `specs/` records MUST NOT be rewritten.
- **FR-007**: The full unit suite, the type check, the production build and
  `./freebuff-verify.sh` MUST pass, and the build MUST stay strictly below 495 MiB.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero Cloudflare Pages statements remain in `AGENTS.md`; both platform statements
  name Workers, OpenNext and Wrangler.
- **SC-002**: `AGENTS.md` stays at or below 200 lines and every required-sentence assertion in
  `__tests__/agent-governance-single-source.test.js` still passes.
- **SC-003**: The protection classifier classifies this PR's paths as a dedicated governance
  change and still refuses an unrelated path.
- **SC-004**: The changed-path set is exactly `AGENTS.md`, `.specify/feature.json`, this
  feature's Spec Kit artifacts and the three Memory Bank files.
- **SC-005**: The full suite, type check and build pass, and the measured build stays strictly
  below 495 MiB.

## Assumptions

- The production platform is Cloudflare Workers: `wrangler.jsonc`, the deploy workflow and the
  `deploy` script all deploy one Worker with static assets, and no Pages deployment exists.
- Wording accuracy is the entire owner-approved scope; no platform, workflow, configuration or
  hosting change is part of this PR.
- The governance digest approval must come from the repository owner after the report is
  published; this PR cannot supply it.
