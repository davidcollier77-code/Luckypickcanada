---
files:
  - "app/lib/lucky-meter/*.js"
  - "app/lib/graphics/materials.js"
  - "app/lib/graphics/workbench.js"
  - "app/lib/graphics/workbench-runtime.js"
  - "components/graphics/CreativeWorkbench.jsx"
  - "components/graphics/WorkbenchAudioPanel.jsx"
  - "components/LuckyMeter*.tsx"
---

# Lucky Meter: one source for every tunable value, shared with the Workbench

The development-only Creative Workbench (`/workbench/creative`) exists so the owner
can judge a finish, layout or tuning before production wears it. That only works
if the Workbench and the production scene read the same values. Each Lucky Meter
component also has one finish family in `app/lib/graphics/materials.js`
(`WHEEL_FINISHES` for the wheel, `RECEPTACLE_FINISHES` for the spout and vessel),
so a finish is tuned in one place.

A change breaks this requirement when any of these is true:

- A Workbench replica or preview (`wheel-workbench.js`, `instrument-prototype.js`,
  `workbench.js`, `workbench-runtime.js`, `CreativeWorkbench.jsx`,
  `WorkbenchAudioPanel.jsx`) repeats a literal, table or helper that production
  already exports. Examples: geometry from `METER_LAYOUT`/`CHAMBER_CUP` in
  `meter-layout.js`, finish records, seasonal palettes from
  `sparks-and-seasonal-colours.js`, tuning bands, defaults or normalisers from
  `sky-audio-scene.js`, or cue keys from `audio.js`. The Workbench must import the
  production export. If production only has the value inline, the change should
  name it in the production module first.
- A production surface of one component is built from another component's
  material or from an inline `new THREE.Mesh*Material({...})` when its family has
  a role for it. For example, a spout surface must use `spoutMetal`/`spoutTrim`
  (`materials.finish(...)`), not the wheel or plaque `gold`.
- A production module (anything reachable from a visitor route, including
  `meter-scene.js` and `components/`) imports a Workbench-only module
  (`wheel-workbench.js`, `instrument-prototype.js`, `workbench.js`,
  `workbench-runtime.js`). The dependency goes from the Workbench to production,
  never the other way.

Incorrect, from PR #2118 before it was fixed: the replica's housing repeats the
production lip radius, so tuning `meter-layout.js` silently leaves the replica
behind:

```js
export const HOUSING_PROFILE = Object.freeze([
  // ...
  [1.116, 0.0],
```

Correct, as it is now:

```js
import { METER_LAYOUT } from './meter-layout.js';
export const HOUSING_PROFILE = Object.freeze([
  // ...
  [METER_LAYOUT.wheel.lipRadius, 0.0],
```

Incorrect, from PR #2122 before it was fixed: `spout-mouth` was built with the
wheel's `gold` while every other spout surface used `spoutMetal`. The test still
passed only because the two colours happened to match.

Correct: `new THREE.Mesh(mouthGeometry, spoutMetal)`.

When a value moves or a new tunable is added, point to the duplicated literal or
the wrong material and name the production export it should use. Where it is
practical, ask for a test that pins the replica to the production constant, as
`__tests__/lucky-meter-wheel-materials.test.js` does for `HOUSING_PROFILE`.
