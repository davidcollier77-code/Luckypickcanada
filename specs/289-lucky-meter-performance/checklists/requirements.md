# Requirements checklist: Lucky Meter render path and arrival bundle

- [x] The first server-rendered composition can paint before the Three.js scene is created.
- [x] Scene creation is cancelled cleanly on unmount and in Strict Mode.
- [x] The Aurora keeps its authored colour, falloff, placement, motion and reduced-motion frame.
- [x] The Aurora sprite uses the same 1 / 0.4 / 0 gradient endpoints and the same 128 px mapping.
- [x] Only the soft Aurora layer is rendered at CSS resolution; sharp layers keep their ratio.
- [x] The celebration and finale are loaded only when they mount, after Start.
- [x] Renderer quality, MSAA, resolution, DPR, particles, lights, reflections, shaders and cadence
  are unchanged.
- [x] Audio sources, cues, volume, sequence and timing are unchanged.
- [x] The Resource-Readiness Hub remains the only preparation system; no new preloader, renderer or
  runtime is added.
- [x] Start shows no second loading screen or wait.
- [x] Mobile Lighthouse median improved from 54 to 66; median TBT from 1.98 s to 0.65 s.
- [x] Initial scripts fell from 521 KB to 496 KB.
- [x] Focused tests, TypeScript and the production build pass.
- [x] The production build is 456.71 MiB, below the 495 MiB limit.
- [x] The complete diff is limited to three production files and this feature directory.
- [x] Limitations are recorded: no physical A17, no audible review, no PageSpeed/CrUX, flat local
  desktop profile, unchanged LCP.
