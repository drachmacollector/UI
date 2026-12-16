# KRONOS · candles become tokens — design notes

Reference: `Sci Fi Crypto forecasing dashboard using kronos.mp4` — 720×900, 30 fps, 54.12 s, 1620 frames.
Social-media card ("AI crypto predictor…"); the UI recording fills **x ≈25–695, y ≈300–870** (≈670×570 px) and bleeds into the dark card edges.

**Target viewport:** fixed **1340×1140** design canvas (2×), scaled to fit. `?native`, `?t=20` supported (t=0 is the start of round 1).

## Layout (design px)

| Region | x | y | w × h |
|---|---|---|---|
| Model card "Kronos-small" | 14 | 6 | 286 × 196 |
| ROUND status pill | NOW−140 | 4 | auto × 26 |
| NOW tag | NOW−22 | 32 | 44 × 20 |
| NOW glass slab | 638 | 46 | 60 × 900 |
| Chart canvas | 0 | 0 | 1340 × 960 (candles left of NOW, fan right of NOW) |
| Price axis | 1250 | — | labels every 500, majors every 1 000 (160 px / $1 000) |
| Axis value tags | 1196 | — | 58 px wide boxes |
| NEXT 24 · MEDIAN panel | 10 | 966 | 645 × 170 |
| Claude Code terminal | 675 | 966 | 655 × 170 |

Candle pitch 12.8 px; forecast step 20.3 px (24 steps end ≈100 px before the axis).

## Colors

| Token | Hex |
|---|---|
| background | radial `#06393b` (bottom centre) → `#032024` → `#010a0c` |
| teal (orb, bands, NOW) | `#2fe3e0`, `#17b8b8`, glow `rgba(40,210,210,.25)` |
| median gold | core `#fffae1`, line `#ffcd6e`, halo `#ffaa3c` @35 % |
| up candle / up paths | `#2ad69a` / `rgb(70,235,190)` |
| down candle / down paths | `#ff4064` / `rgb(255,70,105)` |
| neutral paths | `rgb(60,215,225)` |
| MISS | `#ffa032` |
| HIT | `#3ce696` |
| panel | `rgba(3,18,21,.88)`, rule `#12373a` |
| text | `#d8e8e8`, dim `#5f8486` |
| terminal agents | sonnet `#d86cc8`, opus `#8fa0ff`, kronos teal |

## Typography
JetBrains Mono. Big median 52 px/600 gold with glow; p90/p10 17 px/600; pills 11.5 px; axis 9.5–10.5 px; terminal 10.5 px.

## Components
- **Orb**: radial gradient (white core → cyan → transparent, r≈3.2× core), two spinning perspective ellipses; charge (size/spin speed) rises during "candles → tokens".
- **Fan**: 100 random-walk futures × 24 steps; colour by outcome (up/down/neutral), alpha .3 → .2 as they settle; spark dots on the tips while spraying; p10/p90 bands as bright cyan glowing lines with a gradient fill; gold median drawn as 3 stacked strokes (halo/line/core).
- **Tags**: fan-end tags (p90 teal, median gold with glow, p10 red) and axis tags (+ current price in a filled cyan box).
- **Verdict**: expanding ring (40 → 66 px) + radial flash, "MISS outside p10-p90" (orange) or "HIT inside p10-p90" (green); status pill border recolours.
- **NOW slab**: translucent glass column with bright centre line and teal glow; floor glow beneath.
- **Bottom panels**: big median, p90/p10/spread, slider with red/teal segments + gold marker; terminal with numbered lines, agent column, command, status, blinking caret.

## Interactions & animations (video timestamps) — one round = 9.3 s, 5 rounds, 54 s loop

Measured from the 1 fps overview (sprays visible at 5, 14, 23, 32, 42 s → period 9.3 s) and 5 fps / 2 fps animation passes (3.8–7 s, 8–16 s). Round 1 starts at ≈1.8 s of the video.

| Phase | Round-relative | Video (round 1) | What happens |
|---|---|---|---|
| new candles in | 0–1.9 s | 1.8–3.7 s | newest candles fade in left of NOW (staggered 0.18 s) |
| candles → tokens | 1.9–2.8 s | 3.7–4.6 s | particles stream into the orb, orb swells, rings spin faster |
| next 24 · 100 futures | 2.8–3.8 s | 4.6–5.6 s | paths spray right, tips sparkle, jittery |
| median / bands | 3.8–4.6 s | 5.6–6.4 s | gold median grows left→right, p10/p90 bands + tags fade in, big number counts |
| reading the spread | 4.6–6.0 s | 6.4–7.8 s | hold; paths settle |
| real candle lands | 6.0–7.2 s | 7.8–9.0 s | 6 real candles appear one by one right of NOW |
| verdict | 7.2–8.4 s | 9.0–10.2 s | ring pulse (40→66 px, 0.5 s) + HIT/MISS; round 1 = MISS (orange, 9 s), rounds 2–5 = HIT (green, 18/27/…/46 s) |
| collapse | 8.4–9.3 s | 10.2–11.1 s | fan fades, real candles join history, ROUND n+1 |
| final hold | 46.5–54 s | 48–54 s | a 6th forecast is drawn and held at "reading the spread" |

Other: at ≈50–53 s the caption "candles become **tokens.** the next move, predicted." fades in at the top (1 s ease).
Terminal reveals lines over time; axis tags track the forecast values.

## Assumptions
- The forecast is random-walk mock data; the HIT/MISS verdict is computed honestly from the mock real path vs. the mock p10–p90 band.
- The video's NOW slab is a perspective 3-D plank; it is approximated with a flat CSS glass column.
- Round boundaries were measured at 5 fps / 2 fps from 3.8–16 s; later rounds were assumed to be identical in timing.
- The source's first round starts ~2.4 s into the video; our t=0 is the start of round 1.

## Refinement log

### Pass 1
- Fan made denser and more saturated like the reference: per-path volatility 70–190 → 95–245 (p10–p90 spread ≈ $1.3–1.9k), alpha .3 → .42, 1.25 px strokes plus a faint 5 px bloom stroke on every third path; colour now by outcome vs. the **median** (±$260) instead of vs. the start price, so the top of the fan reads green-teal and the bottom red.
- NOW slab moved to x 684 (video: 345/670 of the UI width).
- History candles given more vertical range (noise 150 → 210) to match the reference's choppier left side.

### Pass 2 (animation timing)
- Round period corrected **10.6 s → 9.3 s** and all phase boundaries re-measured (table above); verified with a 6-frame side-by-side sequence (video 4.8/5.8/7.0/8.6/9.8/11.1 s vs. ours) — spray, median growth, real-candle landing, verdict ring and collapse now land within ≈0.2 s.
- Verdict sequence matches the reference (MISS in round 1, HIT afterwards): the mock "real" path is steered into/outside the p10–p90 band.
- Loop is now 54 s: 5 scored rounds + a held 6th forecast with the closing caption fading in ≈4 s before the loop restarts.
- Price axis re-measured: 154 px per $1 000, 81,000 at y 542.

### Pass 3 (detail)
- 1.5× zoomed comparison of the bottom panels: big median enlarged 52 → 58 px (the reference digits span ≈23 % of the panel width) and nudged up; added the faint warm under-glow the NEXT 24 panel has in the video.
- Terminal, p90/p10/spread block and slider already matched in position and colour; no change.
