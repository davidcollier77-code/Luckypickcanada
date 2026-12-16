# Requirements Checklist: Shared Code Formatting Workflow

**Purpose**: Confirm the specification is complete, testable and aligned with repository governance.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and agent applicability

- [x] The requested outcome is one shared rule for ChatGPT and Freebuff.
- [x] The rule is located inside 🟢 SHARED REPOSITORY REQUIREMENTS and is not duplicated in either agent-only section.
- [x] The acceptance criteria describe explicit changed-file paths and the same paths for write/check operations.
- [x] Generated/ignored outputs, lockfiles, unrelated paths and repository-wide formatting are explicitly excluded.

## Preservation and verification

- [x] Existing Prettier and Tailwind plugin configuration is reused without new dependencies or package scripts.
- [x] The specification prohibits new hooks, editor configuration and alternate formatting systems.
- [x] Runtime/tooling limitations require an accurate blocked or unverified result, not an install or bypass.
- [x] The governance regression test and measured AGENTS.md line budget are included in scope.
- [x] Dedicated governance classification, QA scope and separate owner approval requirements are identified.
- [x] No application, startup, dependency, workflow, .docs or protected checker changes are included.
