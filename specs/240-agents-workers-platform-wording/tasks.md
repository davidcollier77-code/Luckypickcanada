# Tasks: Name the Real Production Platform in Agent Governance

**Feature**: `specs/240-agents-workers-platform-wording` | **Branch**: `freebuff/79d97c8c051f4edad056a7f3-governance-workers-platform`

**Input**: `spec.md`, `plan.md`

## Phase 1: Evidence

- [X] T001 Confirm the deployed platform: `deploy-open-next.yml` runs `wrangler deploy --config ./wrangler.jsonc`, `package.json` runs `opennextjs-cloudflare deploy`, and `wrangler.jsonc` names `.open-next/worker.js`, the `ASSETS` binding and both custom domains.
- [X] T002 Confirm no Pages build or Pages deployment exists in any workflow, script or configuration.
- [X] T003 Locate every Pages statement: two in `AGENTS.md` and three in the Memory Bank, all corrected here; four live references outside this PR's paths — three documents and the `components/LuckyGenerator.tsx` header comment — are named and deferred to T017; the rest are historical `specs/` records.
- [X] T004 Confirm no test or checker pins the Pages sentence, and that `AGENTS.md` is 184 lines against a 200-line limit.

## Phase 2: User Story 1 — correct the governance statements (P1)

- [X] T005 [US1] Replace the shared project-and-platform sentence with Cloudflare Workers deployed through the OpenNext adapter and the existing Wrangler configuration, preserving "Preserve the existing configurations and workflows."
- [X] T006 [US1] Replace Freebuff implementation rule 4 with Cloudflare Workers and the existing OpenNext adapter and Wrangler configuration, preserving the warning against unnecessary platform changes and paid infrastructure.
- [X] T007 [US1] Confirm both edits are single-line replacements and the document remains at 184 lines.

## Phase 3: User Story 2 — align the Memory Bank (P1)

- [X] T008 [US2] Correct the platform fact in `memory-bank/projectBrief.md`.
- [X] T009 [US2] Correct both hosting statements in `memory-bank/techContext.md`, keeping the "Do not introduce a hosting migration as part of unrelated work" boundary.
- [X] T010 [US2] Leave historical `specs/` records unchanged and record the change in `memory-bank/activeContext.md` and `memory-bank/progress.md`.

## Phase 4: User Story 3 — prove the PR is dedicated governance (P1)

- [X] T011 [US3] Run `__tests__/agent-governance-single-source.test.js`: section structure, required sentences and the 200-line limit.
- [X] T012 [US3] Run the Agent MD protection classifier against the real changed paths (expect a dedicated classification) and against the set plus an application file (expect refusal naming that file).
- [X] T013 [US3] Run the Python checker suites (`unittest discover -s .github/scripts`), `scripts/verify-startup.sh`, `bash scripts/verify-speckit-task.sh`, `pnpm exec tsc --noEmit` and `pnpm run test`.
- [X] T014 [US3] Run `./freebuff-verify.sh` and record the measured build size against the 495 MiB cap.

## Phase 5: Documentation and handoff

- [X] T015 Prepare the PR body per `PR_SUBMISSION.md`, including the pre-submission declaration, the QA scope JSON, `governance_changes` naming `AGENTS.md` and its reason, Spec Kit and Library reporting and local results.
- [X] T016 Commit, push the branch and open one regular, non-draft governance PR, then hand off the `/approve-governance <digest>` command from the published report to the owner.

## Phase 6: Recorded follow-up (not part of this PR)

- [ ] T017 Correct the live "Pages" statements outside this PR's nine paths: `.specify/memory/constitution.md`, `.amazonq/rules/memory-bank/tech.md`, `.amazonq/rules/memory-bank/structure.md` and the `components/LuckyGenerator.tsx` header comment ("Deployed on Cloudflare Pages (Next.js + Tailwind)"). Filed as its own authorized task — the constitution is protected governance and the component is application source — so these references are named in `spec.md` and left unchanged here.

## Dependencies and order

`T001–T004` (evidence) → `T005–T007` (governance statements) → `T008–T010` (Memory Bank) →
`T011–T014` (verification) → `T015–T016` (handoff). The classifier check in `T012` must pass
before submission: a governance PR that the protection gate classifies as unrelated cannot
merge regardless of its wording.
