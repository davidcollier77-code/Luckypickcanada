---
files:
  - "app/lib/lucky-meter/meter-scene.js"
  - "app/lib/graphics/materials.js"
  - "components/LuckyMeterStage.jsx"
---

# Lucky Meter: shader, material and audio paths follow their own tier gates

The scene runs with `high`, `balanced` and `constrained` quality tiers. These paths do **not** all share one gate:

- `materials.capabilities.shaderDetail` is `full` on both `high` and `balanced`; it is `reduced` only on `constrained`. The constrained fill source omits its bubbles, refraction and sheen-arc paths. The constrained chamber-glass source omits its refracted-sky pickup, dome sheen and facet twinkle. The constrained vessel-crystal source omits refraction, the diamond lattice and facet twinkle. High and balanced continue to compile the full versions of those shader sources.
- Physical transmission and wheel clear-coat are high-only: `materials.capabilities.transmission` and `materials.capabilities.clearcoat` are enabled only on `high`. Wheel coating must go through `materials.coated(role)`, which returns a standard material without the coated finish keys below high.
- Sound reactivity is a separate gate: `resolvedQuality?.tier === 'high' && !reducedMotion` (the `soundReactive` decision in `meter-scene.js`). Even the high tier has no sound response when reduced motion is enabled.
- Do not generalize every visual sheen as a tier-gated shader path. The vessel's `vessel-liquid-sheen` is a separate mesh/material path; inspect its own condition rather than treating it as the chamber-glass shader sheen.

A change breaks the contract when any of these is true:

- A chamber fill, chamber-glass or vessel-crystal `ShaderMaterial` uses the full source on the `constrained` tier and merely disables its expensive effects with uniforms, instead of selecting the corresponding reduced source through `materials.capabilities.shaderDetail`.
- A uniform absent from the constrained program is still created in its uniforms map or written by setup/frame code. For example, `uBubbles` is created and written only when `chamberShading !== 'reduced'`; the creation and every write must use the same tier decision.
- Physical transmission or wheel clear-coat is enabled below `high`. Do not replace the shared material capability decision with a local tier comparison.
- A new tier decision is made locally where `materials.capabilities` or the existing resolved `quality` already provides the authoritative answer.
- Sound reactivity or another audio-driven binding is installed below `high`, or while reduced motion is on.

Incorrect, from PR #2118 before it was fixed: the constrained fill program `FILL_FRAGMENT_REDUCED` does not declare `uBubbles`, but the entry was always created and always written:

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

When a change adds an effect or uniform to a meter shader, check the reduced source for the specific effect, confirm the uniform is created and written only on tiers that declare it, and verify the tier gate for material transmission/clear-coat and audio separately. A test in `__tests__/` should pin the constrained uniforms map and fragment source (as `__tests__/lucky-meter-wheel-materials.test.js` does for `uBubbles`). State which tier would compile or write the path.
