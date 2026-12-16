# MIROFISH · BTC — automated trading system — design notes

Reference: `Ai trading bot sci fi.mp4` — 720×900, 30 fps, 58.23 s, 1743 frames.
Social-media card ("Automated trading system…"); the UI recording occupies **x 29–690, y ≈255–885** (≈661×630 px). The recording is soft/blurred
(heavy compression + a slight camera blur), and its lower edge fades out — the execution log may continue below the visible area.

**Target viewport:** fixed **1322×1260** design canvas (2×), scaled to fit. `?native`, `?t=30` supported.

## Layout (design px)

| Region | x | y | w × h |
|---|---|---|---|
| Live tape ticker | 10 | 4 | 1302 × 30 |
| Wallet card (magenta) | 6 | 44 | 272 × 318 |
| BTC-5M chart | 296 | 44 | 376 × 318 |
| Order book | 692 | 44 | 240 × 318 |
| #1 Trader card (magenta) | 958 | 44 | 358 × 318 |
| Mirofish swarm graph | 6 | 372 | 1310 × 456 |
| PnL total | 12 | 842 | 474 × 206 |
| Recent trades | 510 | 842 | 448 × 206 |
| Analytics (4 histograms) | 978 | 842 | 338 × 206 |
| Execution log | 6 | 1062 | 1310 × 192 |

## Colors

| Token | Hex |
|---|---|
| background | radial `#1a0610 → #0c0307 → #060104` + edge vignette |
| panel | `rgba(18,5,11,.82)`, rule `#2a0d1b` |
| magenta (cards, price tag, LIVE) | `#ff2a8f` / border `#d0157a` / badge `#e8147a` |
| text | `#eedfe7`, dim `#7d5a6b`, dim-2 `#a58596` |
| bull / win green | `#31e3a4` (PnL curve `#33e0b0`) |
| bear red | `#ff3a62` (nodes `#ff2e5c`) |
| catalyst amber | `#e2b070` |
| median grey | `#968c96` |
| cluster white | `#ebe1e8` |

## Typography
JetBrains Mono. Balance 38 px/700 with soft pink glow; price 17 px/600; trader multiplier 34 px/700; labels 9–10.5 px uppercase with 1.2–2 px tracking (the reference uses very wide-tracked small caps).

## Components
- **Glow card** (wallet, #1 trader): 2 px magenta border, outer + inner glow; glow breathes on a 3.2 s cycle.
- **LIVE badge**: solid magenta, white 10 px/700, glow.
- **Chart**: 64 candles (green `rgba(70,225,160)` / pink `rgba(255,70,140)`), dashed magenta level line, magenta price tag following the last close (.5 s ease), "SIMULATED" footer.
- **Order book**: 5 asks / mid / 5 bids, size bars from the right (red/green 10–12 % fills).
- **Trader card**: "X" + streak number (magenta glow) + green delta; 34-bar rising magenta histogram; deposit / now; market / fund / profit chips.
- **Swarm graph**: 150 canvas nodes in a shallow 3-D volume; depth → size, alpha and bokeh blur (nearest nodes are big soft discs), faint magenta edges between near neighbours of similar depth, signal tags (RESIST, SUPPORT, LONG…) next to mid-depth nodes; legend top-left, cash/PR/trade top-right, stats box, bottom-left BEAR/BULL split.
- **PnL**: exponential teal curve with glow and gradient fill.
- **Recent**: 7 rows, UP/DN pills (green/red 16–20 % fills), newest row tinted.
- **Analytics**: 4 mini bar histograms (volume pink-white, sentiment magenta, momentum green, volatility red).
- **Execution log**: time / event / detail grid, newest on top with a tint.

## Interactions & animations (video timestamps)

| # | Time | Trigger | Change | Duration / easing |
|---|---|---|---|---|
| 1 | 0 → 58 s | timeline | **Balance compounds**: $1.54 (0 s) → $12.05 (10 s) → $113.65 (20 s) → $1,442 (30 s) → $9,226 (40 s) → $65,262 (50 s) → $385,437 (57 s). Fitted `1.54·e^(0.218·t)`. | per-frame |
| 2 | continuous | timeline | PnL curve redraws the exponential, always normalised to full height | 30 fps |
| 3 | continuous | ≈0.9 s | New candle appended, chart scrolls, price tag moves | .5 s ease |
| 4 | continuous | 0.35 s | Order-book sizes flicker | .3 s width |
| 5 | continuous | 30 fps | Swarm nodes drift with parallax; random nodes flare (glow ×2) and decay over ≈1.1 s | linear |
| 6 | continuous | 1.2 s | Trader streak / delta change, histogram breathes | .6 s |
| 7 | continuous | 1.5 s | New trade row slides in at the top of RECENT | .45 s ease-out |
| 8 | continuous | 1.3 s | New execution-log line | .4 s |
| 9 | continuous | 0.5 s | Analytics bars re-randomise | .4 s |
| 10 | 3.2 s loop | CSS | Magenta card glow pulses | ease-in-out |

## Assumptions
- Most small text is illegible in the source; copy was reconstructed to match the visible shapes (e.g. "Gravia_001", "Mirofish · BTC", legend labels, column layouts) and filled with plausible trading vocabulary.
- The canvas likely continues below the visible crop; the execution log is given a full 192 px height.
- Node graph is 2.5-D (canvas) rather than WebGL — the reference motion is a slow drift with depth-of-field, which canvas reproduces cheaply.
- Balance loops every 58 s (the length of the reference) so the compounding effect repeats.

## Refinement log

### Pass 1
- Swarm graph toned down to match the reference: node mix now 4:3:2:1:1 (bear:bull:median:catalyst:cluster), smaller cores (1.4–7.4 px), dimmer grey/white nodes, softer glow (40 %), longer but fainter edge web (190 px, ≤10 % alpha).
- Wallet balance enlarged 38 → 44 px to match the on-video proportion of "$981.34".

### Pass 2 (animation timing)
- 3-frame sequence (10/30/50 s) vs. video: balance read $13.60 / $1,055 / $82.8k against the video's $11.38 / $901 / $77.5k. Re-fitted the growth constant from those three samples: k = 0.2182 → **0.214 /s** (now within ≈3 %).
- Foreground (out-of-focus) nodes restricted to bear/bull colours — the big bokeh discs in the reference are always red or green.

### Pass 3 (detail)
- 2× zoomed comparison of the wallet / chart / #1-trader cards.
- Trade counter and multiplier re-fitted to the readable frames: trades 13 @2 s → 144 @30 s (≈4.67/s), "X" 2.45 → 9.00 (≈0.233/s).
- Wallet stats row raised (bottom 16 → 58 px) and enlarged to 17 px; balance tinted pink-white with a stronger glow, as in the reference.
- Candle generator: weaker sinusoidal drift and larger noise so the chart reads as choppy price action instead of a smooth wave.
