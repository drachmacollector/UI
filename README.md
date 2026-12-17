# Sci-fi dashboard UI recreations

Front-end recreations of the four dashboards shown in the screen recordings in this repo. Everything is mock data, animated on timers.
There is no backend, no trading, no APIs and no wallets.

| Folder | Reference video | What it is |
|---|---|---|
| [`brain-swarm/`](brain-swarm/) | `3D Brain Dashboard for multiple agents.mp4` | light "AGENTS // SWARM CORTEX" dashboard with a 3D x-ray point-cloud brain |
| [`discovery-torus/`](discovery-torus/) | `Crypto trading bot sci fi.mp4` | dark "Discovery Architecture" dashboard with a woven-strand torus |
| [`mirofish-trader/`](mirofish-trader/) | `Ai trading bot sci fi.mp4` | magenta automated-trading dashboard with a swarm graph |
| [`kronos-forecast/`](kronos-forecast/) | `Sci Fi Crypto forecasing dashboard using kronos.mp4` | teal Kronos candle-forecast "fan" dashboard |

Each folder has a `DESIGN_NOTES.md` with layout, colours, type, components, timestamped animations, assumptions and the refinement log.
`docs/compare-*.jpg` shows the video frame (left) next to the recreation (right).

## Run

```bash
npm install
npm run dev          # http://localhost:5173  → root index links to all four
npm run build        # type-check + production build to dist/ (relative paths)
npm run preview      # serve dist/
```

Direct URLs while `npm run dev` is running:
- http://localhost:5173/brain-swarm/
- http://localhost:5173/discovery-torus/
- http://localhost:5173/mirofish-trader/
- http://localhost:5173/kronos-forecast/

URL flag: `?t=12.5` starts the timeline at 12.5 s, so you can jump to a moment from the video.

## Layout and controls

Every dashboard fills the whole browser window and reflows on resize (landscape and portrait). The central animation takes all the space left over by the side panels.

| Dashboard | Controls |
|---|---|
| Brain swarm | drag to orbit (with inertia) · scroll to zoom · hover or click a lobe label (or click near a lobe) to focus that agent · double-click to reset. An x-ray lens magnifies and lights up the brain under the cursor. |
| Discovery torus | drag to tilt (springs back) · scroll to zoom · click to send a shockwave through the strands · double-click to reset. The reticle hunts and locks onto the cursor; strands near the cursor brighten and bend. |
| Mirofish | the swarm parts around the cursor and leans with parallax · hover a node to see its readout and links · click to send a vote shockwave. |
| Kronos | crosshair with a price and time readout · hover a candle for OHLC · hover the forecast fan to see the distribution of all 100 futures at that step (p10, median, p90) with the nearest future highlighted · click a future to pin it for the round · the orb swells when the cursor is near. |

## Tech choices

- **Vite + React 19 + TypeScript**, as one multi-page app. One `npm install` serves all four projects and the root index. Each project stays self-contained in its own folder.
- **three.js** for the two real 3D scenes. The brain is ~150k points with custom shaders: noise-isoline sulci, a fresnel rim and per-lobe activation. The torus is ~1,500 strands drawn as additive line segments.
- **Canvas 2D** for the scenes with lots of fast-moving 2D elements: the Kronos forecast fan (100 paths × 24 steps, glow strokes), the Mirofish swarm graph (bokeh depth of field) and the small waveforms. A charting library could not match these hand-made sci-fi charts, so they are drawn directly.
- **SVG + CSS transitions** for the static-shaped charts: rose, dumbbell, pareto, throughput and bars. CSS keyframes handle the micro-animations (row slide-ins, caret blink, glow pulse).
- **No animation library.** Every motion is driven by a single global clock (`shared/util.ts → appTime()`), so the timeline can be jumped with `?t=` and matched against video timestamps.
- **Fonts:** JetBrains Mono, self-hosted via `@fontsource`, so it works offline.
- **Full-viewport layouts.** CSS grid fills the window. Hero canvases size themselves with `ResizeObserver`, and `shared/util.ts → createPointer()` gives each hero smoothed pointer, drag, wheel and click state. The 2× design measurements in the DESIGN_NOTES still describe the panel styling.

## Tooling used for the analysis

- `tools/extract_frames.sh` runs the ffprobe metadata pass, the 1 fps overview pass and the scene-change pass. It writes to `frames/`, which is git-ignored.
- `tools/sheet.py` builds contact sheets. `tools/crop.py` makes zoomed detail crops.
- `tools/shot.mjs` takes Playwright screenshots against the dev server: `MOUSE=1300,450 node tools/shot.mjs "/kronos-forecast/?t=5" out.png 1920 1080 2500`.
- `tools/interact.mjs` is a scripted interaction smoke test: drag, wheel, hover and click on each hero.
- `tools/compare.py` builds side-by-side images of a video frame and a screenshot.
