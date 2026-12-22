# Lucky Card audio sources

All reveal cues are bundled locally under `public/sounds/` and served from the same origin. No audio is hotlinked at runtime.

## Reveal cue set (`standard_*.mp3`)

The Standard, Premium and Flagship reveal paths share the bundled `standard_*.mp3` cues through the component's single preload fetch, Howler and Web Audio scheduler. These files are Mixkit Sound Effects Free License recordings (cross-checked by content hash for the final beam and discharge cues with Mixkit assets 2596 and 2601).

## Plasma charge bed

- **File:** `/sounds/lucky-card-plasma-charge.mp3`
- **Title:** Electricity reactor buzz
- **Provider:** Mixkit (https://mixkit.co/free-sound-effects/electricity/)
- **Asset:** Mixkit sound effect 904 (`https://assets.mixkit.co/active_storage/sfx/904/904-preview.mp3`)
- **Licence:** Mixkit Sound Effects Free License (free for commercial and non-commercial use, no attribution required)
- **Source format:** 44.1 kHz MP3, 12.06 s, 375 KB (unmodified preview asset)
- **Use:** continuous low-level plasma buzz bed; started at reveal start, ramped in gain to a tier-scaled peak at the final contact, held through the latch and faded out over 1.6 s around flip end. The same file also backs the Howler fallback path.
