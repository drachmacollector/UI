# STANFORD AI LAB / DISCOVERY ARCHITECTURE — design notes

Reference: `Crypto trading bot sci fi.mp4` — 720×960, 30 fps, 26.35 s, 787 frames.
Social-media card with caption "AI Trading Bot"; the product UI is the rounded window at **x 56–663, y 186–935** (607×749 px).

**Target viewport:** fixed **1214×1498** design canvas (2× on-video size), scaled to fit by `shared/Stage.tsx`. `?native` = 1:1, `?t=8` = jump timeline.

## Layout (design px)

| Region | x | y | w × h |
|---|---|---|---|
| Window | 0 | 0 | 1214 × 1498, 1.5 px `#2c3242` border, 22 px radius |
| Title bar | 0 | 0 | full × 36 (bottom rule) |
| Model row | 0 | 36 | full × 34 |
| Chip pipeline box | 14 | 72 | 1186 × 104, three chip rows at y +9/+40/+71 |
| Status row | 0 | 178 | full × 26 |
| Torus viewport | 0 | 206 | 880 × 846 (right rule) |
| Right telemetry column | 881 | 206 | 333 × 846: load 134 · idea 138 · split 106 · cycle 116 · telemetry 168 · pods 98 · dispatch rest |
| Token flow strip | 14 | 1058 | 1186 × 90 |
| Bottom row | 14 | 1154 | rose 360 · benchmarks 470 · pareto rest, h 330, gap 6 |

## Colors

| Token | Hex |
|---|---|
| background | `#05070c` (page `#020306`) |
| panel rule | `#1a2030` / `#252c3c` |
| text | `#cdd2dc`, headings `#e7eaf0` |
| dim | `#6a7384`, `#4a5263` |
| amber (Opus, highlights, sweep band) | `#f2a73a` |
| violet (SOL) | `#a291ff` |
| teal (eval, verified) | `#3fc6b8` |
| red (hacks, leakage) | `#ff4d6a` |
| green (gain) | `#3fd08f` |
| chip grey | text `#a6adbb`, border `#3a4152`, fill `#10141d` |
| chip teal | `#57d6c8` / `#1f5a58` / `#0b2124` |
| chip amber | `#f0aa48` / `#6a4a1c` / `#221808` |
| chip violet | `#b2a5ff` / `#4a428a` / `#16132e` |
| torus strands | white/ice `rgb(217,230,255)`, blue `#99bfff`, teal `#73d9d9`, violet `#b39eff`, amber band `#ffb838` |
| pareto bars | navy `#2e4d72`, slate `#3b404d`, dark `#26364f`, hot `#f2a73a` |

## Typography
JetBrains Mono everywhere (the video's font is a geometric mono — closest Google font). Title 14 px/700 +1.2 px tracking; model names 19 px/700 with a soft glow; chips 11 px; panel headers 10 px uppercase +0.6 px tracking; telemetry 10.5 px.

## Components
- **Chip**: 24 px tall, min-width 104 px, 1.2 px border, tone colours above. *Hot* state (the step being executed): border = text colour, outer glow `0 0 10px -2px`, brightness 1.25; grey chips go near-white. Transition .25 s.
- **Torus ("connectome")**: three.js, ~1 500 woven strands on a torus whose tube is thick on the left and thin on the right (crescent hole), 260 chords crossing the hole, 900 radial "hair" spikes with tip dots, 9 red event dots, a soft blue haze sprite inside the hole; additive blending. An amber band (outer rim only) drifts slowly; a teal band breathes.
- **Overlays**: degree ruler (0/56/140/204/254/330 DEG) with amber caret, "SPIN n° · AXIS LOCK", crosshair reticle with a gold leader line, "[SEARCH-PLAN] OPUS MAP_ELITES HOP (98.1%)" tag, amber **CANDIDATE** box (1.6 px amber border, dark-amber fill, glow).
- **Right column**: Discovery-load square wave (amber, glow), cypher sine (blue), hacks bumps (red); idea-diversity horizontal bars; compute split histogram (amber Opus / violet SOL); cycle-state progress rows; telemetry key/values; 8×4 sandbox pod grid; dispatch queue.
- **Token flow**: 5 interleaved sine traces (white, amber, teal, violet, grey) scrolling, amber "3.39 B TOK / MIN".
- **Rose chart**: 8 polar wedges (inner radius 36), centre ring amber with node count, axis labels KERNEL/BIO/MATH/SYSTEMS; hot wedge amber.
- **Benchmark dumbbells**: before (filled white) → after (hollow) with a mid tick; reward-leakage start dot red with halo; sota-winrate end dot teal; % right-aligned coloured.
- **Pareto**: 7 bars + cumulative line with white dots; hot bar amber with ringed dot; rotated -45° category labels.

## Interactions & animations (video timestamps)

| # | Time | Trigger | Change | Duration / easing |
|---|---|---|---|---|
| 1 | 0–26 s continuous | timeline | Torus slowly sways/spins; "SPIN" readout climbs (109.5° at 4.5 s) | linear |
| 2 | 2.0, 2.5, 3.0 … s | timeline | **Hot chip** advances every ≈0.5 s along the pipeline (cypher.query → map_elites.hop → mcts.select → sol.propose → eval.isolate → meta.distill → sota.verify → row 3 → row 1) | .25 s border/glow fade |
| 3 | continuous | 0.5 s | NODES +1, ITERATIONS, WAVE deg, cypher/eval % jitter | instant |
| 4 | 0–26 s | timeline | Amber band migrates around the rim (bottom ↔ top-left), teal highlights appear on the right side (e.g. 7–8 s, 22–24 s) | slow sinusoid |
| 5 | continuous | 30 fps | Waveforms scroll right→left | linear |
| 6 | ≈0.4–0.7 s | timer | Idea-diversity, compute histogram, pod grid colours shuffle | .4–.45 s |
| 7 | 0–26 s | 1.4 s | Rose wedges breathe; hot wedge moves between frames (MATH most of the time) | .9 s ease |
| 8 | 0–26 s | 1.7–1.9 s | Benchmark mid ticks slide, pareto bars nudge, highlighted pareto bar changes | .8–1 s ease |
| 9 | continuous | timer | Reticle wanders inside the hole; candidate id / SHA / SOTA update | sinusoidal |

## Assumptions
- Header text ("Stanford AI Lab", model names) is reproduced verbatim as fictional dashboard copy from the reference.
- Torus geometry is an approximation: a variable-thickness torus seen at ~35° reproduces the crescent hole; strand counts are lower than the video's "23 976 strands" for performance.
- Small text that is unreadable in the 607 px recording (dispatch rows, some telemetry) was filled with plausible copy in the same format.
- Chip x-positions were measured from a 2× crop of the 4.5 s frame.

## Refinement log

### Pass 1
- Torus rebuilt as a **variable-thickness ring** (tube 0.1→0.65 of R, thick on the left) seen at ~30°: reproduces the reference's off-centre crescent hole; scaled to (0.66, 0.88) so it fills the panel height like the video; 260 chords + blue haze sprite fill the hole; strand alpha raised for the brighter left side.
- Amber sweep restricted to the outer rim (radial mask) instead of whole sectors.
- Rose chart re-measured: centre (178,190), outer ring r 124, wedge radii 36–118, hot wedge moved to the MATH/BIO quadrant (index 3), muted navy/teal palette; KERNEL label moved inside the ring (no clash with the title).
- Benchmark dumbbell axis re-mapped (0 → x172, 600 → x362, rows every 44 px); dot radius 8 → 6.5.
- Pareto bars scaled to 65 % height; token-flow amplitude reduced to a tighter braided band.

### Pass 2 (animation)
- 4-frame sequence (3/8/14/22 s) vs. the video: the colour band was drifting randomly. Now the **amber band travels clockwise ≈12°/s** (bottom-left @3 s → left @8 s → top @14 s) and a rim-masked teal band bursts around 8 s and 22 s, as in the reference.
- Rose: the amber "hot" domain now moves every ≈5.5 s (right → left → lower-left → right) and swells to full radius, matching the video's sequence.
- Pareto: amber highlight stays on StaleBench, then jumps to Timeout (≈22 s in the video).

### Pass 3 (detail)
- 2× zoomed comparison of the telemetry column: the cypher and hacks traces were drawn across the wrong labels. Re-stacked the DISCOVERY LOAD block so each trace sits directly under its label (square wave y 9–23, cypher y 63, hacks baseline y 96) — now matches the reference layering.
- Idea-diversity bars 4 → 4.5 px; sandbox-pod palette weighted towards greys (the reference shows mostly idle grey pods with sparse colour).
