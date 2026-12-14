# Requirements checklist — complete live Lucky Meter

- [x] CHK-001 No elapsed-time limit replaces a working scene. Verified by removing the 5 s parent
      lock and the 3 s first-frame watchdog, and by the 13,051 ms live hand-over.
- [x] CHK-002 Readiness means a produced and presented frame. Verified by the unit test that requires
      two animation frames and by the browser canvas measurements.
- [x] CHK-003 The complete CSS meter remains the genuine-failure fallback. Verified by the
      unavailable-scene, frame-error and context-loss tests.
- [x] CHK-004 A restored context waits for a new presented frame. Verified by the scene and stage
      tests.
- [x] CHK-005 One complete composition on every screen. Verified by the surface quality tests and by
      the phone/tablet/desktop renderer, canvas and plaque measurements.
- [x] CHK-006 Density may adapt. Verified: 3.0× on the 359 × 472 phone canvas, 2.0× on the 480 × 632
      tablet/desktop canvas, each the highest step that fits the 2.2 MP budget.
- [x] CHK-007 The introduction still reveals the leaves and the instrument together. The arrival gate
      and entry-phase tests pass; the arrival capture shows both layers.
- [x] CHK-008 The reveal is one reading. Verified by the live reveal: wheel angle, percentage,
      colour, chip and number all match the stored result.
- [x] CHK-009 Palettes, selection, tiers, persistence and audio are unchanged. No file that defines
      them was modified.
- [ ] CHK-010 Physical-device and audible verification: BLOCKED — no device attached. Reported, not
      claimed.
