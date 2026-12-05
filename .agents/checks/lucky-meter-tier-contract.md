---
files:
  - "app/lib/lucky-meter/meter-scene.js"
  - "app/lib/graphics/materials.js"
  - "components/LuckyMeterStage.jsx"
---

# Lucky Meter: high-only paths must be absent below their tier, not switched off

The Lucky Meter scene runs on `high`, `balanced` and `constrained` quality tiers.
Costly rendering paths (glass transmission, clear-coat, refraction, bubbles, sheen
arcs, twinkle, sound reactivity) belong to the upper tiers only. The project's
contract, stated in `app/lib/graphics/materials.js` and `meter-scene.js`, is that a
lower tier never compiles, creates or writes those paths. Disabling them with a
zero uniform or an `undefined` value is not enough, because the device that can
least afford it still compiles and links the program.

A change breaks the contract when any of these is true:

- A `ShaderMaterial` used below the high/balanced tiers gets the full fragment
  source with an effect turned off by a uniform, instead of the matching
  `*_FRAGMENT_REDUCED` source selected from `materials.capabilities.shaderDetail`
  (`chamberShading` in `meter-scene.js`).
- A uniform exists only in the full program but is created in the uniforms map
  on every tier, or a frame or setup step writes
  `material.uniforms.<name>.value` on a tier whose program does not declare it.
  Every write to a tier-specific uniform has to be guarded by the same tier
  decision that created it.
- A `MeshPhysicalMaterial`, or `clearcoat`, `transmission` or `thickness` keys, are
  set on a non-high tier outside the shared library. Wheel surfaces get coating
  only through `materials.coated(role)`, which strips those keys below high.
- A new tier decision is made locally (comparing `quality.tier` strings in a new
  place) where `materials.capabilities` or the existing resolved `quality`
  already answers it. This lets the material library and the scene disagree.
- Sound reactivity or another audio-driven path is installed when it is not
  `high` or when reduced motion is on (see `soundReactive` in
  `meter-scene.js`).

Incorrect, from PR #2118 before it was fixed: the constrained fill program
`FILL_FRAGMENT_REDUCED` does not declare `uBubbles`, but the entry was always
created and always written:

```js
uniforms: { /* ... */ uBubbles: { value: 0 } },
// ...
fillMaterial.uniforms.uBubbles.value = 0.45;
```

Correct, as it is now:

```js
...(reduced ? {} : { uBubbles: { value: 0 } }),
// ...
if (chamberShading !== 'reduced') fillMaterial.uniforms.uBubbles.value = 0.45;
```

When a change adds a new effect or uniform to a meter shader, check that the
reduced source has no trace of it, that the uniform is created and written only
on the tiers that declare it, and that a test in `__tests__/` asserts the
constrained uniforms map and fragment source (as
`__tests__/lucky-meter-wheel-materials.test.js` does for `uBubbles`). Say which
tier would compile or write the path.
