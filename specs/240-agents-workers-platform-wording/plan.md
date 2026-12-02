# Implementation Plan: Name the Real Production Platform in Agent Governance

**Branch**: `freebuff/79d97c8c051f4edad056a7f3-governance-workers-platform` | **Date**: 2026-11-29 | **Spec**: `specs/240-agents-workers-platform-wording/spec.md`

**Input**: Feature specification from `specs/240-agents-workers-platform-wording/spec.md`

## Summary

Replace the two Cloudflare Pages statements in `AGENTS.md` with the platform the repository
actually deploys — Cloudflare Workers through the existing OpenNext adapter and Wrangler
configuration — and remove the same stale claim from the Memory Bank's project identity and
technical context. No other wording, requirement, checker, workflow or configuration changes.

## Technical Context

**Language/Version**: N/A (Markdown governance and documentation)

**Primary Dependencies**: None changed

**Storage**: N/A

**Testing**: Vitest governance suites, the Python Agent MD protection classifier suite,
`scripts/verify-startup.sh`, the Spec Kit gate

**Target Platform**: Repository governance

**Project Type**: Single Next.js application with repository-level governance tooling

**Constraints**: `AGENTS.md` stays within 200 lines; only the platform sentences change; the
production build stays strictly below 495 MiB

**Scale/Scope**: 2 sentences in `AGENTS.md`, 3 Memory Bank statements, 3 Spec Kit artifacts,
1 feature pointer

## Constitution Check

*GATE: evaluated before Phase 0 and re-evaluated after Phase 1.*

- **Owner scope and preservation** — PASS. The owner approved exactly this wording change; every other requirement in the document is preserved verbatim.
- **Smallest correct change** — PASS. Two single-line replacements plus the Memory Bank statements that would otherwise contradict them.
- **Protected areas** — PASS with the required declarations. `AGENTS.md` is protected: the PR carries the governance change declaration and needs the owner's `/approve-governance <digest>` plus the existing environment authorization gate.
- **Production build limit** — PASS by verification; no build input changes, and the build is measured anyway.
- **Security and data integrity** — PASS. No security, secret, binding, validation or data path is touched.
- **Cost control** — PASS. No service or tool is introduced; the wording actively discourages paid infrastructure.
- **Spec Kit workflow** — PASS. `spec.md`, this plan and `tasks.md` are the stage artifacts.
- **QA requirements before specification** — PASS. Inspected first: `agents_md_protection.py` and its tests (dedicated-path rules), `__tests__/agent-governance-single-source.test.js` (required sentences and the 200-line limit), `scripts/verify-startup.sh` (the startup sentence), the protected-file workflow and CODEOWNERS, and the governance checker's `governance_changes` requirement.

## Project Structure

```text
AGENTS.md                                        # two platform statements corrected
memory-bank/projectBrief.md                      # platform fact corrected
memory-bank/techContext.md                       # hosting facts corrected, boundary preserved
memory-bank/activeContext.md                     # durable record of the change
memory-bank/progress.md                          # durable milestone
specs/240-agents-workers-platform-wording/       # spec, plan, tasks
.specify/feature.json                            # pointer
```

No application, workflow, checker, test, threshold or dependency change. Historical `specs/`
records are untouched.

## Phase 0: Research and evidence

| Question | Finding |
| --- | --- |
| What does the repository actually deploy? | `.github/workflows/deploy-open-next.yml` runs `wrangler deploy --config ./wrangler.jsonc`; `package.json` uses `opennextjs-cloudflare deploy`; `wrangler.jsonc` names `.open-next/worker.js`, the `ASSETS` binding and both custom domains. No Pages deployment exists. |
| Where does `AGENTS.md` state the platform? | Exactly two places: the shared project-and-platform bullet and Freebuff implementation rule 4. |
| Does any check pin the old wording? | No. The governance suite pins required sentences, section structure, the 200-line limit, the protection workflow and CODEOWNERS, not the platform sentence. |
| Does any other live document repeat it? | `memory-bank/projectBrief.md` and `memory-bank/techContext.md` carry three statements, corrected here; `docs/`, `.freebuff/` and the workflows carry none. Four live references outside this PR's paths are named in `spec.md` and deferred to T017: `.specify/memory/constitution.md`, `.amazonq/rules/memory-bank/tech.md`, `.amazonq/rules/memory-bank/structure.md` and the `components/LuckyGenerator.tsx` header comment. |
| Does the change fit the governance classifier? | Yes: `AGENTS.md`, `memory-bank/*.md`, `specs/<feature>/(spec|plan|tasks).md` and `.specify/feature.json` are all accepted in dedicated-governance mode. |

## Phase 1: Design

**AGENTS.md.** Keep both sentences single-line and keep every adjacent requirement. The
platform sentence gains the deployment mechanism (OpenNext adapter, existing Wrangler
configuration) so the statement is actionable, not just renamed. The document stays at 184
lines.

**Memory Bank.** `projectBrief.md` and `techContext.md` state the corrected platform;
`techContext.md` keeps its "Do not introduce a hosting migration as part of unrelated work"
boundary. `activeContext.md` and `progress.md` record the change and its evidence.

**Nothing else.** No test, workflow, checker, configuration or application file is edited; the
existing governance suite is the proof that the document's structure and required wording
survive.

### Verification design

| Check | Command | Pass condition |
| --- | --- | --- |
| Governance suite | `vitest run __tests__/agent-governance-single-source.test.js` | All tests pass, including the 200-line limit and the startup-sentence assertion |
| Protection classifier | `python3 .github/scripts/agents_md_protection.py` with the real changed paths, and with an unrelated path added | Dedicated with no offending path; refused with the unrelated path named |
| Python checker suites | `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` | All pass (also inside the gate) |
| Type check | `pnpm exec tsc --noEmit` | Exit 0 |
| Unit suite | `pnpm run test` | All files and tests pass |
| Repository gate | `./freebuff-verify.sh` | All steps pass, build size recorded |

## Complexity Tracking

No violations to justify. The change is prose plus its required records.
