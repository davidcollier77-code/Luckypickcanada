# Button click audio — source and licence

The shared action-button click was replaced on 2026-12-10 with one real recording
of a light switch being pressed. The file is not synthesised and is not an
electronic notification, game sound or computer-interface beep.

## Selected recording

- **Title:** Light switch sound
- **Artist:** not individually credited; the listing publishes the recording
  through the Mixkit library (Envato).
- **Provider / creator:** Mixkit, by Envato.
- **Sound page:** https://mixkit.co/free-sound-effects/discover/switch/
  (item “Light switch sound”).
- **Direct source:** https://assets.mixkit.co/active_storage/sfx/2579/2579.wav
- **Original duration:** 0.167 s
- **Original format:** stereo, 44.1 kHz, 16-bit PCM WAV, 30,130 bytes
- **Licence:** Mixkit Sound Effects Free License —
  https://mixkit.co/license/modal/sfxFree/ (linked from
  https://mixkit.co/license/)
- **Acquired:** 2026-12-10
- **Local replacement:** `public/sounds/button-click.wav`
- **Local duration:** 0.153 s
- **Local format:** stereo, 44.1 kHz, 16-bit PCM WAV, 27,044 bytes
- **Processing:** removed 13.6 ms of leading room tone, kept the single press
  transient and its natural body, normalized the peak from 0.291 to 0.720
  (2.47× gain), and applied raised-cosine 2 ms and 25 ms edges. Produced with
  Python's standard `wave`, `array` and `math` modules; no synthesis, DSP
  library or sound generator was used.
- **Measured signal:** peak 0.7199, RMS 0.0653.

The recording is one short, dry switch press with a sharp onset and a natural
mechanical body. It is used at volume 0.32 with a single pooled Howler instance,
so it stays quiet under the site's visual and audio identity.

## Licence verification

The Mixkit Sound Effects Free License states that items “can be used in your
commercial and non-commercial projects for free”. It permits the licensee to
“download, copy, modify, distribute and publicly perform the Sound Effect Items
on any web or social media platform”. It permits use in an End Product that
incorporates the item and is larger in scope and different in nature than the
item. It does not require attribution. It forbids redistributing the item on its
own, as stock, in a tool or template, or with source files. This repository uses
the recording only as an integrated press cue inside the website, which is an
end product; the source is recorded here regardless of the no-attribution term.

The same licence and provider already cover the Lucky Meter arrival wind and
rustle recordings in `public/sounds/lucky-meter-arrival-audio-sources.md`.

## Use in the product

- `app/lib/audio.js` owns `preloadButtonClick()` and `playButtonClick()`.
- `components/ResourceReadiness.jsx` prepares the sound on the first pointer or
  key intent and plays one click for an enabled action control.
- Existing explicit `playButtonClick()` calls remain and collapse into the same
  45 ms repeat window, so a single press never plays twice.
- The sound never plays on hover.
- Rapid presses stop the previous instance before restarting, and the Howl uses
  `pool: 1`, so copies cannot overlap.
- Disabled controls are ignored.

## Listening review

The agent environment cannot play audio for a subjective listening check. The
owner should audition `/sounds/button-click.wav` and confirm that it reads as one
short, natural physical switch press, is subtle at the site's volume, and is not
a beep, notification or game sound. The source page also provides a preview
player. The measured duration and peak are signal evidence, not a substitute for
that listening review.
