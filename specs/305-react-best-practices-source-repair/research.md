# Research: React Best-Practices Upstream Source Repair

**Date**: 2026-12-15

## Confirmed Failure

Documentation refresh PR #2179 reported one failed download for /vercel-labs/agent-skills/react-best-practices. Its report timestamp is 2026-12-15 10:21:52 America/Halifax. The configured URL ended in skills/react-best-practices/AGENTS.md and returned HTTP 404 after two attempts.

The updater preserved the existing local document and failed the refresh. That is the required fail-closed behaviour, not a defect to suppress.

## Replacement Verification

- Current upstream repository: https://github.com/vercel-labs/agent-skills
- Retired path: skills/react-best-practices/AGENTS.md — unavailable (HTTP 404).
- Candidate full reference: https://raw.githubusercontent.com/vercel-labs/agent-skills/main/skills/react-best-practices/REFERENCE.md — retrieved successfully.
- Upstream REFERENCE.md Git blob SHA: 4e340a50684a8e7811d5bfa4df48bd9989d0fd87.
- Existing .docs/creation/_vercel-labs_agent-skills_react-best-practices.md Git blob SHA: 4e340a50684a8e7811d5bfa4df48bd9989d0fd87.
- Both files contain 108,212 bytes and their fetched content is identical.
- skills/react-best-practices/SKILL.md is an entrypoint/metadata file. It identifies the MIT license and references the full compiled guide; it is not a substitute for the complete reference snapshot.

The snapshot already contains the correct complete reference. Replacing or rewriting it would add no value and would create avoidable documentation churn.

## Other Active Source References

The current manifest is the operational source registry. The current .docs/AGENT_SKILL_ATTRIBUTION.md also named AGENTS.md as the source, so that active provenance pointer must be updated to REFERENCE.md. Repository code search found the stale path in those two active records; an older Spec 096 plan records the path as historical context and is intentionally not rewritten.

The source entry is present in inventory and routed to both creation and polishing. Those values, ordering, lastUpdated and all other sources are unrelated and must remain unchanged.

## Updater and Workflow Behaviour

- scripts/refresh-docs.js consumes the URL configured in .docs/manifest.json. It does not infer replacements when upstream paths move.
- scripts/test-refresh-docs.js already covers non-200 responses, HTTP 404 handling, failed downloads, preservation of the known-good snapshot, integrity validation and report status. No regression-test or updater logic change is required for this one-value source correction.
- .github/workflows/refresh-docs.yml deliberately fails the job when a refresh reports download, validation or consistency problems. This safeguard must remain.
- When an open auto/docs-refresh PR is reused, the workflow restores pending snapshots but uses the default-branch manifest as the authoritative source/group/inventory configuration. A fix made only on the bot branch would therefore not persist. The source mapping must land on main through this dedicated PR before the next normal refresh.

## Decision

Change only the manifest URL and matching attribution source path. Preserve the existing full snapshot, all other manifest values, updater code, regression tests, retry/integrity/fail-closed behaviour and workflow schedule. Do not manually dispatch the refresh; the owner merge followed by the next normal scheduled run provides the end-to-end confirmation.
