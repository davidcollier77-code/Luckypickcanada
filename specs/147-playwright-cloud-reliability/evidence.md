# Evidence: Live-Site Screenshots Through the Wrapper

These two captures are the screenshot evidence for **SC-003** ("A screenshot
captured through the wrapper is a valid 1.5 MB PNG") and **T013** ("Run with
`LD_LIBRARY_PATH` unset and confirm the correct page title, then capture a
1.5 MB screenshot"), both taken with the wrapper against
`https://luckypickcanada.ca`.

| File | Viewport | Size | Supports |
| --- | --- | --- | --- |
| `evidence/live-home-desktop.png` | 1280 × 720 | 1,548,683 bytes (1.48 MiB) | SC-003, T013 — desktop capture of the live homepage through the wrapper |
| `evidence/live-home-mobile.png` | 390 × 844 | 545,140 bytes (0.52 MiB) | SC-003, T013 — mobile capture of the live homepage through the wrapper |

The desktop capture is the 1.5 MB PNG SC-003 describes. The mobile capture is
the second viewport taken in the same verification run: the same wrapper, the
same `--browser=chromium` default and the same unset `LD_LIBRARY_PATH`. Neither
file is a visual-regression baseline; the committed baselines live under
`tests/visual/__screenshots__/` and are unrelated to this feature.
