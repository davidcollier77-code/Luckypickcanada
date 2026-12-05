# Implementation Plan: The Meter Answers the Sound (High Tier)

**Feature**: `specs/272-lucky-meter-high-tier-sound-response`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-272`

**Base**: `main` at `7fc502a2900658f6c71e5b2f4425e25ece4d4586`, the squash merge of PR #2127
(Spec 271, PR 1 of the approved three-PR plan). Spec 272 targets `main` and does not rewrite the
merged Spec 270 or PR 1.

## Summary

On the high performance tier, the production three-dimensional Lucky Meter follows the sound the site
already plays. The scene resolves one quality before creating the shared surface, asks for the
existing `reactiveAudio` capability only on that tier, and binds the existing shared envelope to the
four approved visual systems through the existing binding function. The values are applied inside
the scene's existing per-frame `update` and released in its existing `dispose`. The workbench's
existing four-band sliders scale those bands live through one optional patch on the scene and one
optional prop on the stage component. The existing Creative Workbench gains one descriptor that
mounts the real `LuckyMeterStage` through the same `preview` mechanism the final episode uses, so the
high-tier response is inspected on the real scene rather than on the Spec 218 prototype. No new analyser, audio context, player, renderer, route, sound, cue, asset
or dependency is introduced.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2 (dev).

**Runtime**: Node `26.x` (`package.json` engines); locally Node 26.14.0 and pnpm 10.30.3.

**Graphics**: existing `createCreativeSurface`, `selectGraphicsTechnologies`, `getRenderQuality`,
`createLightRig`, `createParticleField` and the scene's existing materials.

**Audio**: existing Howler mix and shared `createAudioReactive` envelope; no audio object is created
by this PR.

**Tests**: Vitest 5 and React Testing Library; additions to the existing scene, stage and workbench
suites. Playwright stays in CI Visual QA.

**Constraints**: production build strictly below 495 MiB; no new public route, asset, dependency,
protected file or governance change; the balanced and constrained tiers are untouched; reduced motion
and every fallback path preserved.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — implements PR 2 of the owner's approved plan, using the owner's five answers. |
| Verify before acting | Pass — PR 1's head `272e5901` is the base; the scene, runtime and workbench were read first. |
| Spec Kit sequence | Pass — specify and plan precede tasks and implementation. |
| Existing graphics/audio systems | Pass — the existing requirements, bindings, materials, rig and particle field are extended, not duplicated. |
| Preservation | Pass — artwork, geometry, palettes, medallion and wheel movement, timings and the three finale experiences are untouched. |
| Protected files | Pass — no protected file changes; no declaration or approval command is needed. |
| Resource conservation | Pass — no dependency, sound, player, asset, route or paid service is added. |
| Build limit | Pass — one scene branch, one optional prop, one descriptor and one page branch; measure the build before handoff. |

## Changes

| Area | Before | After | Why |
| --- | --- | --- | --- |
| Meter scene | requirements omitted reactive audio | high tier requests `reactiveAudio` | The meter must follow the mix it already hears. |
| Meter scene | quality resolved inside the runtime only | resolved once with `getRenderQuality` and passed on | The request and the stage must agree on one tier. |
| Meter scene | fixed authored uniforms | holders written by the shared bindings and applied in `update` | Four approved systems answer the envelope. |
| Meter scene | teardown released the surface only | every binding is released first | No binding can outlive its surface. |
| Meter scene | no tuning input | optional `audioTuning` patch and `setAudioTuning` | The four bands are tunable live. |
| Production stage | no tuning input | optional `audioTuning` prop and live seam | The workbench's existing sliders reach the real meter. |
| Production stage | no quality input | optional `quality` prop forwarded | The Workbench can force the high tier on the real stage. |
| Workbench catalogue | prototype descriptor only | one production-stage descriptor with `preview` | The real meter is inspected, not an imitation. |
| Workbench page | finale preview branch only | a second preview branch mounting the real stage | The real component, with no canvas or capture. |

## Files

| File | Change |
| --- | --- |
| `app/lib/lucky-meter/meter-scene.js` | Resolve the tier, request `reactiveAudio` on high, bind the four systems, apply in `update`, release in `dispose`, add the tuning patch and `setAudioTuning`. |
| `components/LuckyMeterStage.jsx` | Accept optional `quality` and `audioTuning` props and forward both to the scene. |
| `app/lib/graphics/workbench.js` | Add the production-stage descriptor with `preview: 'lucky-meter-stage'`. |
| `components/graphics/CreativeWorkbench.jsx` | Mount the real stage for that descriptor, with the tier, reduced motion and a date-resolved palette; reuse the four sliders as its tuning; refuse capture. |
| `__tests__/lucky-meter-dimensional-renderers.test.js` | High-tier bindings, authored values on the other tiers, envelope response, live tuning and disposal. |
| `__tests__/lucky-meter-stage.test.jsx` | The optional quality and tuning props are forwarded. |
| `__tests__/graphics-creative-workbench.test.js` | The new descriptor, its preview marker and the prototype's unchanged behaviour. |
| `specs/272-lucky-meter-high-tier-sound-response/{spec,plan,tasks,evidence}.md`, `checklists/requirements.md` | This feature's artifacts. |
| `.specify/feature.json` | Points at this feature directory. |
| `memory-bank/activeContext.md`, `memory-bank/progress.md` | Current state and durable milestone. |

## Design

### One tier for the request and the stage

`createLuckyMeterScene` resolves `quality ?? getRenderQuality()` before creating the surface and
passes it as the surface's `quality`. The requirements therefore ask for `reactiveAudio` only when
that tier is `high`, and the stage the runtime builds reports the same tier, so `high` in the scene
and `surface.plan.tier` can never disagree at creation.

### Four existing systems, one shared envelope

After the scene has built its chambers, vessel, light rig and particle field, it registers five
bindings when a reactive object exists:

| Approved system | Existing target | Existing binding |
| --- | --- | --- |
| Twelve-chamber cell glow | each fill material's `uGlow` | `bindValue(cells, 'glow', level)` |
| Active chamber liquid | the selected fill's `uGlow` | `bindValue(liquid, 'glow', bass)` |
| Crystal vessel | the glass material's `uBrightness` | `bindValue(vessel, 'glow', level)` |
| Bounded motes | `createParticleField`'s `setIntensity` | `bindValue(motes, 'sparkle', highs)` |
| Tier light rig, breathing | `createLightRig`'s `pulse` | `bindValue(rig, 'level', level)` |
| Tier light rig, accents | `createLightRig`'s `pulse` | `bindValue(rig, 'accent', transient)` |

The holders are plain numbers. `update` reads them where it already publishes the matching uniform,
so no material, geometry, node, shader or loop is added. The particle field already publishes its
authored intensity every frame, so the sparkle is added there; the particle binding that follows
level would be overwritten by that same line, and the approved band for the motes is the highs.
The rig's breathing and its accents are two bands, so they are bound separately and published
through the rig's own `pulse`, whose decay stays authored by `lighting.js`. When no reactive
object exists — the other tiers, reduced motion, no audio support — `update` publishes exactly
the authored values.

### One live tuning seam

The workbench's existing four sliders already carry a `{ level, bass, highs, transient }` patch.
The scene accepts the same patch, normalises it with the shared `normalizeTuning` and applies it
as `1 + (value - 1) * band` to the multiplicative responses (or as a factor on the motes'
sparkle and the rig's two strengths). Identity `1` is exactly the production response and `0`
leaves the authored value. `setAudioTuning` merges a later patch between frames; the scene is
never restarted. The production stage passes the first patch into creation and later ones through
that seam, exactly as the finale's seam does.

### The Workbench inspects the real meter

The catalogue gains one descriptor with `preview: 'lucky-meter-stage'`, `renderer: 'three'`,
`dimension: '3d'` and a representative mobile stage. The page renders the production `LuckyMeterStage` in the existing stage
frame with the workbench's forced tier, reduced motion and a palette resolved after mount (so the
local date cannot hydrate a different tree). Capture is refused exactly as the finale preview's is,
and the route keeps its development-only gate. The Spec 218 prototype descriptor stays as it is; it
is no longer the only meter the Workbench shows.

## Risks

| Risk | Mitigation |
| --- | --- |
| The request and the stage disagree on the tier, so nothing binds | The quality is resolved once and shared. |
| A tier other than high gains a response early | The request and the binding are both keyed to `high`. |
| A visible change on the other tiers | Their authored values are published untouched, covered by a test. |
| A binding survives its surface | Every binding is released before the surface is disposed. |
| A tuning value is `NaN` or out of range | The shared normaliser ignores unknown bands and clamps to `0…1`. |
| A tuning change restarts the scene | The seam merges the patch and the next frame applies it. |
| The medallion or wheel moves on the beat | No binding targets their transforms; a test asserts they are unchanged. |
| The Workbench becomes a second renderer | It mounts the production component through the existing preview mechanism. |
| A server/client date mismatch hydrates two trees | The palette is resolved after mount. |
| Build size | No new dependency or asset; measure the build before handoff. |

## Verification

- Focused suites for the scene, stage and workbench.
- `pnpm exec tsc --noEmit`.
- `pnpm run test`.
- `SPEC_KIT_BASE_REF=7fc502a2 ./freebuff-verify.sh --pre-submit`.
- `pnpm build` and the combined `.next` + `public` size, strictly below 495 MiB.
- Playwright/Visual QA and the PR-triggered checks remain CI work.
