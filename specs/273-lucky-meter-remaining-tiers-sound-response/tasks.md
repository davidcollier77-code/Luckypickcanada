# Spec 273 tasks

- [x] T001 Verify the branch base is the Spec 272 head `ffaa4447` and create the Spec 273 branch
      from it; PR 2 and the merged work are not rewritten.
- [x] T002 Add the frozen per-tier response scale next to the scene constants.
- [x] T003 Request `reactiveAudio` whenever the resolved tier has a non-zero scale, and gate the
      bindings on that instead of the high tier alone.
- [x] T004 Apply the tier scale to the tuned cells, selected chamber and crystal.
- [x] T005 Apply the tier scale to the motes' sparkle addition and the rig's pulse strength.
- [x] T006 Update the focused suite: all three 3D tiers request the plan and bind six systems;
      balanced responds a little less than high and constrained less than balanced; disposal and
      identity behaviour are unchanged.
- [x] T007 Record this spec in the Memory Bank and point the Spec Kit feature selectors at it.
- [x] T008 Run the focused suites, `pnpm exec tsc --noEmit`, the pre-submission gate, the full
      suite and the production build with its size check.
- [ ] T009 Review the complete diff and hand off the regular, non-draft PR against the Spec 272
      branch, then review its CI report and automated reviews.
