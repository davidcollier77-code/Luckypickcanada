# Lucky Meter welcome voice — source and licence

One welcome voice recording was produced offline on 2026-12-15 for the Lucky Meter home-page
entry loading transition.

## 1. Welcome voice

- **Spoken wording:** “Welcome to your Lucky Meter.”
- **Local file:** `public/sounds/lucky-meter-welcome-voice.wav`
- **Format:** mono 16-bit PCM WAV, 24 kHz, 1.568 s, 75,296 bytes
- **SHA-256:** `ae2d838492f61e8e743a2d4346af48773219fd03bcc9281c722ea65508a25cf8`
- **Peak:** 0.72 · **RMS:** 0.1131
- **Voice model:** Kokoro-82M v1.0 by hexgrad —
  https://huggingface.co/hexgrad/Kokoro-82M (Apache License 2.0,
  https://www.apache.org/licenses/LICENSE-2.0)
- **Voice list:** https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
  (`af_heart`, American English female, overall grade A)
- **Synthesis runtime (offline authoring only):** `kokoro-onnx` Python package with the
  ONNX conversion and voices pack from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
  - `kokoro-v1.0.onnx` — 325,532,387 bytes, SHA-256
    `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5`
  - `voices-v1.0.bin` — 28 MB voices pack, SHA-256
    `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`
- **Model card training-data note:** Kokoro-82M's model card states its weights are
  Apache-2.0 and its training data is permissive/non-copyrighted audio with IPA labels,
  including public-domain, Apache/MIT and synthetic audio, plus CC BY audio listed on the
  model card. The model card does not require per-output attribution; the source and
  licence are recorded here regardless.
- **Generation settings:** language `en-us`, voice `af_heart`, speed `0.90`, text exactly
  `Welcome to your Lucky Meter.` (no additional words or punctuation beyond the final full
  stop).
- **Derivative processing (Python standard library/NumPy only):** trimmed leading/trailing
  near-silence at −50 dBFS with a 20 ms pad; peak-normalised to 0.72; 12 ms fade-in;
  25 ms fade-out. No pitch shift, reverb, compression or other effects.
- **Intelligibility check:** an offline Vosk small English ASR pass transcribed the file as
  “welcome to you're lucky meter” (the expected homophone of “your”; both brand words are
  exact). The asset was not auditioned by a human in the authoring environment.
- **Acquired / produced:** 2026-12-15.

## Licence verification

Kokoro-82M is published under the Apache License 2.0, which permits commercial and
non-commercial use, modification and redistribution with the licence notice and attribution
preserved. The model card and voices list above are the authoritative source for the model
and voice licence. The synthesis runtime was used only at authoring time on a developer
machine; neither the model nor `kokoro-onnx` is shipped to visitors or required at runtime.
No remote speech service, paid runtime dependency or browser-native speech synthesis is
used.

## Use in the product

`app/lib/lucky-meter/audio.js` owns one lazily loaded Howler sound for this recording inside
the existing Lucky Meter audio module. It is not part of the shared 14-cue `SOUND_SOURCES`
set or the readiness hub's awaited audio resource, so its failure cannot delay or fail meter
readiness. `app/lib/lucky-meter/entry-transition.js` calls
`playLuckyMeterWelcomeVoice()` once per committed homepage entry (on the click, not
pointerdown/hover/focus/cancel/direct visit/Start), through the existing gesture-unlocked
Howler context. It plays at 0.9 authored volume while the existing “Preparing your Lucky
Meter…” entry overlay is displayed. `releaseLuckyMeterAudio()` stops and unloads it with
the rest of the Lucky Meter audio.
