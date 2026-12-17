# The Resonance Card — visual concept

A portrait 4:5 keepsake card for the Lucky Meter. One card design, two variation axes: reading and season.

## The idea

The card turns the finished Lucky Meter reading into a collectible object. The live instrument becomes a gold-framed wheel with the fixed 7:30 maple-leaf pointer resting on the selected Lucky Colour. A curved crimson-and-gold **LUCKY METER** plaque sits above the wheel, matching the real instrument's arched enamel banner, gold rolled edges, maple leaves and end scrolls. The centre medallion carries the resonance percentage and tier. The Little Spark is set below in illuminated italic gold, followed by two enamel plaques: **Your Lucky Colour** on the left and **Your Lucky Number** on the right. The footer closes with the Lucky Pick Canada seal and wordmark, the season palette strip, the invitation “Discover your daily resonance”, the large website address and the entertainment-only notice.

## Corrections in this refinement

- Restored the prominent **LUCKY METER** plaque above the wheel. It uses the real Lucky Meter's visual treatment: a curved crimson enamel band in a rolled gold frame, arched gold lettering, a gold maple leaf at each end, two gold screws and a gold scroll on each side. The banner plate is 440px wide; with its end scrolls the plaque spans 562.2px (x 318.9–881.1) and 180–305.9px vertically. It sits 11px below the top rule, overlaps the wheel crown by 64px and leaves 51.1px above the medallion.
- Reversed the lower plaques to match the real experience: **Your Lucky Colour** is on the left (x 84–580) and **Your Lucky Number** is on the right (x 620–1116).
- Kept the resonance percentage in the wheel's central medallion. The medallion label “RESONANCE” is now 11px Cinzel 700, above the large percentage and tier. The right-hand plaque is labelled “YOUR LUCKY NUMBER” and shows the separate 1–50 draw. The distinction is visible at a glance.
- Kept `luckypickcanada.ca` in the footer and made it prominent for phone viewing: Manrope 800 at 46px, 457.6 × 46px, in warm gold with subtle flanking rules. At a 390px-wide phone display it renders at about 14.95px; at 360px it renders at about 13.8px. This is 2.56× the previous 18px size.
- Added the quiet invitation “Discover your daily resonance” above the URL in Playfair Display italic 600 at 27px. It is plain typography, not a button or advertisement panel.
- Retained the Lucky Pick Canada seal and wordmark in the masthead and footer, and the notice “LUCKY METER · FOR ENTERTAINMENT ONLY”.

## What stays the same

- 1200 × 1500 px (4:5) layout, gold foil frame, night-sky field, wheel, pointer, medallion, Spark, plaques and colophon.
- Same artwork, typography, lighting and render quality on every card.
- Typography: Cinzel for labels and branding, Playfair Display for the percentage, number, colour name, invitation and Spark, Manrope for small metadata and the URL.
- Lucky Pick Canada seal and gold maple-leaf pointer.
- Spark fitting rules: messages longer than 42 characters use the 38px long fit; a post-render check also moves any wrapped default Spark into the long fit.

## What varies

### Reading variations

The three reading versions are the Low, Medium and High Resonance tiers. They are not image-quality levels. The reading changes the resonance percentage, tier label, Lucky Number, Lucky Colour and Little Spark. The card design stays the same.

| Example | Edition | Reading | Lucky Number | Lucky Colour | Little Spark |
| --- | --- | --- | --- | --- | --- |
| `resonance-card-low-5.png` | Summer | 5% · Low Resonance | 1 | Prairie Sunflower `#D6A11F` (index 3) | Spark-20 (74 characters) |
| `resonance-card-low-8.png` | Winter | 8% · Low Resonance | 42 | Champagne Gold `#C6A15B` (index 4) | Spark-20 (74 characters) |
| `resonance-card-low-30.png` | Spring | 30% · Low Resonance | 7 | Cherry Blossom `#E9A6B8` (index 0) | Spark-18 (71 characters) |
| `resonance-card-medium-31.png` | Autumn | 31% · Medium Resonance | 26 | Mustard Gold `#B58A32` (index 4) | Spark-28 (71 characters) |
| `resonance-card-medium-65.png` | Summer | 65% · Medium Resonance | 15 | Prairie Sunflower `#D6A11F` (index 3) | Spark-09 (69 characters) |
| Seasonal cards (`resonance-card-spring.png`, `summer`, `autumn`, `winter`) | Four seasons | 72% · High Resonance | 15 | Season default | Spark-17 (38 characters) |
| `resonance-card-high-100.png` | Summer | 100% · High Resonance | 50 | Prairie Sunflower `#D6A11F` (index 3) | Spark-20 (74 characters) |

- `resonance-card-low-high-comparison.png` is the 2-up reading comparison. Both cards use the Summer edition, Prairie Sunflower and Spark-20. Only the reading changes: 5% · Low Resonance · Lucky Number 1 versus 100% · High Resonance · Lucky Number 50. The board states that both cards use the same design, artwork, palette and render quality.
- `resonance-card-reading-tiers.png` shows Low 8%, Medium 31% and High 72% in the same Spring edition, so the reading is the only change.
- `resonance-card-low-medium-variants.png` is the 2 × 2 board of the four Low and Medium examples. The Medium 31 card uses Forest Green `#405B42` as its second ambient accent. The Medium 65 card uses Georgian Teal `#2F8A8C`.
- The three reading versions are Low, Medium and High. They are not three image-quality settings.

### Seasonal variations

The four seasonal versions are Spring, Summer, Autumn and Winter. They are not image-quality levels. The season changes the 12-colour wheel palette, selected Lucky Colour, palette strip, ambient light and edition date. The reading stays the same (72% · High Resonance · Lucky Number 15 · Spark-17).

| Edition | Date | Lucky Colour | Wheel palette | Ambient light |
| --- | --- | --- | --- | --- |
| Spring | May 18, 2026 | Tulip Rose `#C25C79` | Spring (12 colours) | Rose and lilac |
| Summer | July 25, 2026 | Lake Huron `#2E6F8E` | Summer (12 colours) | Lake teal and sunflower gold |
| Autumn | October 10, 2026 | Burnt Orange `#C45A24` | Autumn (12 colours) | Burnt orange and goldenrod |
| Winter | December 17, 2026 | Silver Frost `#AAB7C4` | Winter (12 colours) | Silver frost and sapphire |

- `resonance-card-four-seasons.png` is the wide four-season comparison (2300 × 895).
- `resonance-card-collection.png` is the 2 × 2 four-season board (1620 × 2131).
- `resonance-card-variation-guide.png` shows both axes and states that there are no standard, premium or image-quality versions. Every card uses the same design and render quality.

## Project assets used

- `public/images/lucky-meter-night-sky.webp` — card sky.
- `public/logo-official.svg` — Lucky Pick Canada maple-clover seal.
- `public/assets/golden-maple-leaf.svg` — pointer, plaque leaves and gold ornaments.
- `specs/265-lucky-meter-wheel-materials/evidence/high-{spring,summer,autumn}.png` — actual seasonal wheel renders.
- `app/lib/lucky-meter/sparks-and-seasonal-colours.js` — seasonal palettes, colour names, HEX values and all 30 Little Sparks.
- `app/lib/lucky-meter/config.js` — tier labels/ranges, Lucky Number range 1–50, URL and entertainment-only positioning.
- `app/fonts.js` — Cinzel, Playfair Display and Manrope.

## Winter wheel note

The available `high-winter.png` evidence render predates the current winter palette (Spec 279). The winter card uses the same actual wheel render, recoloured chamber by chamber to the current winter palette: Evergreen, Ruby Red, Sapphire, Amethyst, Champagne Gold, Cranberry, Pine Green, Burgundy, Midnight Blue, Teal, Copper and Silver Frost.

## Low 5% boundary example

`resonance-card-low-5.png` tests the bottom boundary: 5% · Low Resonance · Lucky Number 1 · Prairie Sunflower `#D6A11F` (Summer, index 3) · Spark-20 (74 characters). It uses the same Summer edition, colour and Spark as the High 100% boundary card, so only the reading values change.

- The LUCKY METER plaque holds. “LUCKY METER” measures 322 × 67.1px, with 8.9px and 9.1px clear space to the two leaves. The plaque sits 51.1px above the medallion.
- The medallion holds. The 5% digits measure 51 × 99.8px, the percent sign 31 × 42px, and “LOW RESONANCE” 154.5px. All medallion elements sit inside the inner circle; the worst corner is 10.7px inside.
- The colour plaque holds on the left. “YOUR LUCKY COLOUR” measures 230.8px inside the 496px plaque. “Prairie Sunflower” uses the 34px long-name fit and measures 276 × 34px inside the 440px colour row.
- The number plaque holds on the right. “YOUR LUCKY NUMBER” measures 230.8px inside the 496px plaque. Lucky Number 1 measures 41 × 102px, with clear space between the two leaves.
- Spark-20 wraps to two lines with a 21.3px gap above the plaques. The footer URL sits at the standard position.

## High 100% boundary example

`resonance-card-high-100.png` tests the top boundary: 100% · High Resonance · Lucky Number 50 · Prairie Sunflower `#D6A11F` (Summer, index 3) · Spark-20 (74 characters).

- The medallion holds. The 100% number uses a 100px three-digit fit instead of the default 116px. The digits measure 159.5 × 86px, the percent sign 31 × 42px, and “HIGH RESONANCE” 162.2px. The worst corner sits 7.5px inside the inner circle.
- The colour plaque holds on the left. “Prairie Sunflower” measures 276 × 34px inside the 440px colour row.
- The number plaque holds on the right. Lucky Number 50 measures 112.9 × 102px inside the 496px plaque.
- Spark-20 wraps to two lines with a 21.3px gap above the plaques. The footer URL sits at the standard position.

## Footer and phone readability

- The colophon starts at 1200px and ends at 1403.5px, leaving 54.5px to the inner frame edge at 1458px.
- Lucky Pick Canada brand row: seal 42px, wordmark 22px Cinzel, subline “THE RESONANCE CARD”; row measures 379.8 × 42px.
- Invitation: “Discover your daily resonance”, Playfair Display italic 600 at 27px, 366.3 × 27px.
- Website address: `luckypickcanada.ca`, Manrope 800 at 46px, 457.6 × 46px, with 64px gold rules on each side.
- Entertainment notice: “LUCKY METER · FOR ENTERTAINMENT ONLY”, Manrope 600 at 10.5px, 308.1px wide.
- A 390px-wide phone preview was rendered and checked. The URL is clearly readable at about 14.95px effective size.

## All 30 Little Sparks contact sheet

`resonance-card-all-30-sparks.png` is a 6 × 5 contact sheet of all 30 Little Sparks on the Resonance Card. Each card keeps the same reading (72% · High Resonance · Lucky Number 15) and rotates through the four seasonal editions. Each caption shows the Spark ID, character count, line count, gap above the plaques and fit status.

- All 30 messages fit. The sheet summary is **30 / 30 FIT · 0 OVERLAPS**.
- 2 messages use the default 48px fit on one line with a 37px gap: Spark-17 and Spark-22.
- 28 messages use the long 38px fit. 4 fit on one line with a 68px gap (Spark-02, Spark-03, Spark-04 and Spark-05). 24 wrap to two lines with a 21px gap.
- The longest message is Spark-20 (74 characters): “Doing your best today may look different from yesterday, and that is fine.” It wraps to two lines and leaves a 21.3px gap above the plaques.
- The fit rule uses the long fit for messages longer than 42 characters. This catches Spark-02 and Spark-04 (46 characters), which wrap to two lines at 48px and would overlap the plaques by 24.4px. A post-render check also moves any default Spark that wraps to two lines into the long fit.

## Layout-fit and source checks

- Long Sparks use a 38px fit: Playfair Display italic, line-height 1.24, max-width 880px. The Spark block starts 8px higher at 798px. The plaques stay at 974px and the colophon stays at 1200px.
- All four Low/Medium variant Sparks wrap to two lines and leave a 21.3px gap above the plaques. On the reading-tiers board, Low 8% and Medium 31% use the two-line fit with a 21.3px gap, and High 72% stays on one line with a 37.1px gap.
- The palette arrays in the card match the project's Sparks & Seasonal Colours definitions exactly: 12 colours per season, in the same order and with the same HEX values. Every selected Lucky Colour is at its stated wheel index in its season palette.
- All 30 Little Sparks in the card match the project's `LITTLE_SPARKS` list exactly, in order and wording.
- “MEDIUM RESONANCE” uses 12.5px Cinzel with 0.09em tracking. It measures 163.1px inside the 230px medallion. “LOW RESONANCE” stays at 14px and measures 154.5px.
- “Prairie Sunflower” (17 characters) uses 34px Playfair Display. It measures 276px inside the 440px colour row. The other colour names stay at 39px.
- Single-digit percentages and Lucky Numbers (5%, 8%, Lucky Number 1 and 7) stay centred in the medallion and number plaque. The 5% boundary card keeps the 5% number row at 84px wide inside the 230px medallion. The 100% boundary card uses a 100px three-digit fit; its number row measures 192.5px inside the 230px medallion, and all medallion elements sit inside the inner circle.

## Deliverables

All artwork is in `design-concepts/resonance-card/`:

- `resonance-card-low-5.png` — corrected 5% Low Resonance card (1200 × 1500).
- `resonance-card-high-100.png` — 100% High Resonance card (1200 × 1500).
- `resonance-card-low-high-comparison.png` — Low 5% versus High 100% comparison (1620 × 1210).
- `resonance-card-four-seasons.png` — wide four-season comparison (2300 × 895).
- `resonance-card-collection.png` — 2 × 2 four-season comparison (1620 × 2131).
- `resonance-card-all-30-sparks.png` — all 30 Little Sparks fit sheet (2188 × 2583).
- `resonance-card-spring.png`, `resonance-card-summer.png`, `resonance-card-autumn.png`, `resonance-card-winter.png` — seasonal cards (1200 × 1500 each).
- `resonance-card-low-8.png`, `resonance-card-low-30.png`, `resonance-card-medium-31.png`, `resonance-card-medium-65.png` — additional reading examples (1200 × 1500 each).
- `resonance-card-reading-tiers.png` — Low, Medium and High tiers in one season (1680 × 946).
- `resonance-card-low-medium-variants.png` — Low and Medium examples board (1620 × 2131).
- `resonance-card-variation-guide.png` — reading and season axes guide (1900 × 867).

## Suggested social-sharing caption

Every day has its own resonance. See today’s Lucky Colour, Lucky Number and Little Spark on the Lucky Meter. Discover your daily resonance at [https://luckypickcanada.ca](https://luckypickcanada.ca). For entertainment only.

## Scope

This is a standalone visual concept. No application source, configuration, tests or tracked repository files were changed. The files in this folder are new, untracked artwork. The working renderer is `/tmp/resonance-card/index.html` and is not part of the repository.
