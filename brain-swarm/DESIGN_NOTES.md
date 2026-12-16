# AGENTS // SWARM CORTEX — design notes

Reference: `3D Brain Dashboard for multiple agents.mp4` — 720×960, 30 fps, 30.16 s, 901 frames.
The video is a social-media card: a dark frame with a caption ("AI Agent Swarm…") wrapping a screen recording.
Only the screen recording is the product UI. It occupies **x 72–648, y 218–941** of the video (576×723 px).

**Target viewport:** the dashboard is authored on a fixed **1152×1446** design canvas (2× the on-video size, so 1 video px = 2 design px)
and scaled to fit any window (`shared/Stage.tsx`, letter-boxed with the page background). At the video's own resolution (720×960)
it renders at ≈ 720×904. Add `?native` to the URL for 1:1 pixels, `?t=12` to jump the timeline to 12 s.

## Layout (design px, canvas 1152×1446)

| Region | x | y | w × h | Notes |
|---|---|---|---|---|
| Page padding | — | — | 12 top / 14 sides | background `#d9dfe0` |
| Header | 14 | 12 | 1124 × 58 | title left, pills centre-left, clock right |
| KPI strip | 14 | 78 | 1124 × 60 | 7 equal cells, 1 px dividers |
| CORTEX panel | 14 | 146 | 838 × 782 | 30 px head, 726 px 3D viewport, 24 px foot |
| Slice column | 860 | 146 | 278 × 782 | AXIAL / CORONAL / SAGITTAL, 3 equal panels, 8 px gap |
| TASK INGEST | 14 | 936 | 370 × 238 | |
| AGENT CHAT | 392 | 936 | 746 × 238 | |
| THROUGHPUT | 14 | 1182 | 430 × 216 | |
| 6 AGENTS | 452 | 1182 | 306 × 216 | |
| tail -f agents.log | 766 | 1182 | 372 × 216 | |
| Footer | 14 | 1406 | 1124 × 30 | 1 px top rule |

Grid gap everywhere: **8 px**. Layout is a fixed composition (not reflowing); the Stage scales it uniformly.

## Colors

| Token | Hex | Use |
|---|---|---|
| page bg | `#d9dfe0` | outer background |
| panel | `#e7ecec` | panel fill |
| viewport | radial `#eef2f2 → #e2e8e8` | cortex 3D background |
| line | `#a3adae` | panel borders (1 px) |
| line-soft | `#c6cfd0` | inner dividers |
| ink | `#142023` | primary text, sulci points `rgb(18,28,33)` |
| ink-2 | `#33444a` | secondary text |
| dim | `#7a888b` | labels / meta |
| dim-2 | `#9aa6a8` | faint sub-labels |
| cyan | `#1f97aa` | accent: active label bg, focus card head, active bars |
| cyan-ink | `#157f90` | agent names in chat, active sulci |
| cyan-soft | `#b8dbe2` | active KPI cell |
| cyan-bg | `#cfe6ea` | highlighted chat / log rows, orchestrator pill |
| black tag | `#111a1d` | CORTEX tag, AGENT CHAT tag, "! flag" tag, inactive bars |
| slice brain | `#1a3a42 → #0a1416` | dense dark slice renders |
| slab | `#35c3d6` @ 32 % additive | slice cyan beam |

## Typography
- Family: monospace throughout; closest Google font **JetBrains Mono** (slightly condensed, slashed/dotted zero). Self-hosted via `@fontsource/jetbrains-mono`.
- Title "AGENTS" 29 px / 500; "// SWARM CORTEX" 17 px / 400.
- Clock "THU 09:41:11" 29 px / 500, letter-spacing 1 px.
- KPI value 23 px / 500 tabular; KPI key 10 px uppercase, +0.4 px tracking.
- Panel headers 11.5 px / 600; body 11.5–12 px; meta 9.5–10.5 px.
- Line height ≈ 1.2 for numbers, rows use fixed heights (22–29 px).

## Spacing
Panel inner padding 10–12 px; rows: ingest 22 px, chat 29 px, bars 26 px, log 18.5 px, focus-card rows 27 px. Footer 30 px.

## Components
- **Pills** (header): 27 px high, 1.5 px border `#3c4a4f`, radius 2 px, 7 px dot. Active "orchestrator · running" = cyan border + `#cfe6ea` fill, dot blinks (1.6 s ease-in-out).
- **KPI cell**: key/value + 44×16 sine sparkline at right; TOOL CALLS cell is permanently highlighted (`#b8dbe2`).
- **CORTEX head**: black tag 130 px wide, path text, right meta "agents 6 · links N · [ ]".
- **Viewport**: four 16 px corner brackets (2 px `#2d3a3e`), axis gizmo bottom-left, footer "cam az … el … · zoom …x" (live from the camera).
- **3D brain** (three.js points, ~150 k): cerebrum surface where sulci = iso-lines of 3-D simplex noise (dark, alpha .85), gyrus fill (grey, alpha .28), cerebellum with horizontal stripes, brain-stem, interior haze. Additive x-ray look via `depthTest:false`.
- **Lobe labels** (HTML, projected each frame): `name.md · lobe` 11.5 px/600 on translucent chip + sub-line 9.5 px; active = cyan chip with white text; 9 px node dot (cyan + 4 px halo when active). Labels flip side depending on screen x.
- **Tracts**: quadratic-bezier fibre bundles (2.6 k points each) from ORCHESTRATOR to each lobe; dark thin line when idle, pulsing cyan band when active.
- **Focus card**: 376 px wide, 1.5 px `#4fb2c2` border, 28 px cyan header, 4 rows (role / task / tool / confidence). Consensus variant: agents / result / checks / ship ("waits for your yes" in cyan).
- **Slice panels**: header (AXIAL z +50.8 mm), L/R markers, dark brain render inside a 1.5 px ellipse ring, cyan slab beam, "slab 56 mm · 99°", footer with focused file and "-28,40 · 100%".
- **Task ingest rows**: 46×17 type badge (DOC/CODE/MAIL/WEB/API; first one cyan), title, route ("→ coder" bold for routing rows, "ok +7" dim). Routing rows get a 2 px cyan underline that grows from the left.
- **Agent chat**: tabs (active underlined 2 px ink), numbered rows: agent name in cyan-ink, message; current row has cyan-bg and a blinking block caret.
- **Throughput**: 0–40 grid, 0s–30s axis, cyan line + 16 % area, dashed grey error line, square marker + "tasks N" label at the head.
- **6 AGENTS**: rank, name, 9 px bar (black; active = cyan with "»"), value. Width transitions .8 s `cubic-bezier(.2,.8,.2,1)`.
- **tail -f**: timestamp + text rows, newest row highlighted, oldest row faded.
- **Footer**: "every task: plan → act → verify" · handle (17 px) · "never ships · deletes · pays without your yes".

States: no pointer interactions are shown in the video (it is an autonomous replay), so hover states are not defined beyond the root index page.

## Interactions & animations (video timestamps)

| # | Time (video) | Trigger | What changes | Duration / easing |
|---|---|---|---|---|
| 1 | 0–30 s continuous | timeline | Camera orbits: readout "cam az" goes 53.3° → 576° over 29 s ⇒ **18.0 °/s**; elevation drifts 8.5–19.3°; zoom 0.95–1.13× | linear az, sinusoidal el/zoom |
| 2 | 0, 2.3, 4.6, 6.9 … s | timeline | Focus agent switches every **≈2.0–2.3 s**: planner → research → coder → critic → executor → memory, twice | card cross-fade ≈0.3 s |
| 3 | same | focus change | Active lobe label turns cyan, its tract becomes a pulsing cyan bundle, that lobe's points tint cyan | ≈0.4 s exponential approach |
| 4 | ≈24 s → end | timeline | **consensus · 6/6**: every tract and the whole cortex turn cyan; card shows "6 / 6 agree … waits for your yes" | ≈1 s fade-in |
| 5 | 8 s, 18 s | critic focus | black "! flag · contrast 3.9:1" tag appears next to critic label | .35 s slide-in |
| 6 | 8 s, 18 s | timeline | "x-ray sweep NN mm" indicator top-right with a moving cut plane through the cloud | ≈2.6 s sweep |
| 7 | continuous | 1 s | Clock ticks; T+ counter; KPIs (tasks, tool calls ≈ +23/s, tokens/s) update | instant |
| 8 | continuous | typing | Chat bottom row types char-by-char with block caret; active tab follows focus | ~11 chars/s |
| 9 | continuous | ~1.1 s | tail -f appends a line; counter "109 lines" increments | .45 s slide-up |
| 10 | continuous | 250 ms | Throughput line extends to the right | — |
| 11 | continuous | ~1.2 s | Agent bar values increment, bars ease to new widths | .8 s |
| 12 | 0–30 s | timeline | "links 1282 → 1368" counter in CORTEX header | ≈2.9/s |

## Assumptions
- The 3D brain is procedural (no anatomical mesh available offline); sulci are noise iso-lines, which reproduce the worm-like gyri at a glance.
- Font identified as JetBrains Mono (closest Google font to the condensed mono in the video).
- The social-media handle in the footer ("X: kiosa @…") belongs to a real person; it is replaced by a neutral placeholder `@your_handle`.
- Slice views are re-renders of the same point cloud with a dark palette, not true MRI slices.
- Values that are unreadable (e.g. some log lines) were filled with plausible text in the same style.

## Refinement log


### Pass 1
- Re-measured focus timing from the focus-card header at 1 fps: switched from 4.2 s/agent to **2.0 s/agent**, order planner→research→coder→critic→executor→memory, two loops, then consensus (≈24 s).
- Camera pulled back (dist 4.25 → 4.75) and look-at raised so the brain sits lower in the viewport with the cerebellum visible, as in the video.
- Sulci noise frequency lowered (3.1 → 2.5) and the second octave reduced so gyri read as long smooth "worms" instead of fragmented speckle; gyrus fill lighter and denser for the milky x-ray look.
- Chat rows keyed by message so only the new row animates (previously every row re-faded on each focus change); message text darkened to ink.

### Pass 2 (animation & camera)
- Side-by-side sequence at 1/5/9/26 s showed the camera azimuth was 90° off (our az 90° looked at the frontal pole; the video's az 67° is a side view). Orbit now maps az 90° → right-hemisphere side view, frontal lobe on the right.
- Brain silhouette reshaped: stronger temporal-lobe bulge, flatter/higher frontal underside, larger and denser cerebellum tucked under the occipital lobe; camera distance 5.2 for the video's ~75 % panel width.
- Gyri frequency lowered again (2.05) with thinner iso-band → fewer, longer, smoother sulci; added a **fresnel rim** (edge-on surface points darken/thicken) for the glassy dark outline of the reference; active lobe fill alpha ×2.3 for the broad cyan wash.
- X-ray sweep re-timed to ≈7.5 s and ≈18 s (video shows it at 8 s and 18 s).
- Fixed a crash for negative timeline values (`?t` smaller than load time) in the phase calculation; labels near the viewport edges now flip inward instead of being clipped.

### Pass 3 (detail)
- 1.5× zoomed comparison of the bottom third: chat rows tightened 29 → 25 px with bolder agent names; ingest titles medium weight; footer handle 18 px/600.
- Throughput now matches the reference behaviour: the series **grows left→right** along the 0–30 s axis (≈4 samples/s) with values hovering 3–9 instead of a scrolling window climbing to 15+; resets after 30 s.
- Task-ingest list rotates every 4.2 s (was 1.8 s; the video list is nearly static during 30 s).
- Production build: `base: './'` so `dist/` works from any path.
- Perf: slice views subsample 32 % of the cloud and render at half rate (headless software GL 9 → 14.5 fps; real GPUs run 60 fps).
