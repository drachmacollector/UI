# Summary

All four dashboards were recreated as working, animated front ends with mock data. Each one has a DESIGN_NOTES.md and three logged refinement passes (layout, animation timing, detail).
Work was committed throughout and pushed to **`main`**. The pushes to `main` succeeded. The session branch `claude/keen-goodall-9zmryj` holds the same commits.

## Install & run

```bash
npm install
npm run dev     # open http://localhost:5173 — the root index links to all four
```
- Brain swarm: `/brain-swarm/`
- Discovery torus: `/discovery-torus/`
- Mirofish trader: `/mirofish-trader/`
- Kronos forecast: `/kronos-forecast/`

`npm run build` type-checks and builds everything to `dist/` with relative paths. `?t=SECONDS` jumps the timeline. `?native` shows 1:1 pixels.
Requires Node 18+ and a WebGL-capable browser. Headless software GL runs the brain at about 15 fps; a normal GPU runs it at 60.

## What was recreated and how close it is

Each `docs/compare-*.jpg` shows the video frame (left) next to the recreation (right).

| Project | Recreated | Fidelity |
|---|---|---|
| **brain-swarm** (3D Brain Dashboard) | Every panel: header with live clock, 7 KPI cells with sparklines, the CORTEX x-ray brain with projected lobe labels, tracts, focus card, x-ray sweep and live camera readout, the axial/coronal/sagittal slice views, task ingest, typing agent chat, a growing throughput chart, tool-call bars, tail -f log and footer. | **High** for layout, colours, type and timing. The camera orbits at 18°/s. Focus moves to the next agent every 2 s across 6 agents, twice, then consensus 6/6 at about 24 s, as measured. **Medium** for the brain itself: it is procedural, with noise-isoline gyri, so it reads as a brain but is not anatomically exact. |
| **discovery-torus** (Crypto trading bot) | Title, model row, a 17-chip pipeline with the highlight stepping every 0.5 s, status row, the strand torus with a crescent hole, spikes and a travelling amber/teal band, reticle, candidate box, degree ruler, the full telemetry column, token-flow strip, rose, dumbbell and pareto charts. | **High** for header, chips and right column; the zoomed comparison matches. **Medium-high** for the torus: same crescent silhouette, colours and sweep direction, but fewer strands and a cleaner outline than the video's denser, hazier ring. |
| **mirofish-trader** (Ai trading bot) | Live tape, wallet with compounding balance (fitted to three video samples, within about 3%), candle chart with price tag, order book, #1 trader streak card, swarm graph with depth-of-field nodes and an edge web, PnL curve, recent trades, analytics histograms and execution log. | **Medium-high.** The source video is blurry, so a lot of small text was reconstructed. Layout, colours, glow cards and the overall motion match. |
| **kronos-forecast** | Model card, ROUND n/5 status pill, the NOW glass slab, orb with spinning rings, candles flowing in as tokens, a 100-path forecast spray, gold median, p10/p90 bands and tags, real candles landing, the HIT/MISS verdict ring, the closing caption, the NEXT 24 panel and the Claude Code terminal. | **High.** The round timing was measured from the video: 9.3 s per round, 5 rounds plus a held finale, 54 s loop. A side-by-side sequence lines up within about 0.2 s, and the MISS-then-HIT verdict order matches. |

## Known gaps

- **Brain**
  - The brain mesh is procedural. The video's brain has softer, glassier shading and labels with leader lines; ours have none.
  - The slice views re-render the point cloud rather than showing true MRI-style cross-sections.
- **Torus**
  - Strand density and the misty interior are lighter than the reference.
  - The torus keeps its thick side on the left and sways rather than fully spinning, because that is how it appears in the video.
- **Mirofish**
  - The video is out of focus, so most small labels and numbers are plausible stand-ins, not exact copies.
  - The UI may continue below the visible crop. The execution log was given a nominal height.
- **Kronos**
  - The NOW slab is a flat CSS glass column, not the slanted 3D plank in the video.
  - The "real candle" label that rides the median is not reproduced.
- **General**
  - The videos are autonomous replays with no cursor, so no hover or click states could be observed. The dashboards have no interactive states beyond the root index cards.
  - There is one fixed composition per project, scaled to fit the window. It does not reflow responsively, because the references are single fixed-aspect screens.

## Key assumptions

- **Only the inner screen recording is the product UI.** Each video is a social-media card with a caption and a dark frame around the recording, so that frame was not recreated.
  - Each dashboard is designed at 2× the recording's on-video size: 1152×1446, 1214×1498, 1322×1260 and 1340×1140.
  - At the video's own resolution the dashboard scales to fit.
- **Font.** JetBrains Mono is used everywhere as the closest Google font to the monospace in all four videos.
- **Footer handle.** The real person's X handle in the brain footer was replaced with `@your_handle`.
- **Copy from the videos.** Header text such as the lab name and model names is reproduced as fictional dashboard copy.
- **Timings.** The detailed animation timings and the rest of each project's assumptions are in its DESIGN_NOTES.md.
