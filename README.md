# ELI LAB FILTERS

A local-first, browser-native analog imaging laboratory. Open `index.html` directly in a modern browser (including from `file://`). Ordered classic scripts avoid local ES-module CORS restrictions. No build tool, package manager, local server, backend or external image service is required.

## Signal-lab architecture
The application is split into three systems:
1. **Scene graph** — independently toggleable SVG/image layers, opacity and blend order. The included *Paths Crossing — Station Study* scene is authored as multiple SVG object layers plus a procedural raster optical plate.
2. **Signal chain** — non-destructive ordered passes. Every pass reads the previous stage and writes into a separate ping-pong buffer. Effects can be bypassed, reordered, inspected or removed.
3. **Look variation** — deterministic seeded parameter perturbation; user looks can be saved locally in browser storage.

## Effect families
- **Photo:** exposure / tone.
- **Optics:** lens distortion, chromatic aberration, vignette, softness, highlight diffusion and light leaks.
- **Film:** emulsion response, toe / shoulder, colour crossover, grain, halation, gate weave, dust and scratches.
- **Tape / video:** Y/C separation approximation, chroma delay and bleed, luma/chroma noise, horizontal jitter, tracking bands, dropouts, head switching, CCD-style noise and interlace.
- **Display:** CRT curvature remap, scanlines, phosphor triad, beam modulation and bloom.
- **Print:** paper tint / texture, dot gain, ink density and edge darkening.
- **Overlay:** camcorder OSD.

## Accuracy notes
This is an artistic analog-image model, not an electrical or chemical laboratory calibration. The tape Y/C treatment is a simplified composite-video approximation; CRT phosphor and beam behaviour are stylised; halation and bloom use thresholded blurred light. The processing stages are explicit and replaceable.

## Roadmap
- **M1 — Optical / emulsion refinement:** per-channel lens profiles, calibrated film response curves, richer highlight scattering, variable grain spectra and frame-gate movement.
- **M2 — Tape / video refinement:** NTSC/PAL composite encoding models, burst/phase errors, time-base correction, head-switching noise and temporal frame variation.
- **M3 — CRT / display refinement:** display profiles, phosphor persistence, aperture grille / shadow mask variants and geometric screen glass.
- **M4 — Authoring:** effect groups, masks, keyable parameters, preset import/export and scene compositing.
- **M5 — Motion:** video source, temporal simulation and browser-side export.
- **M6 — Acceleration:** WebGL2 renderer backend with Canvas 2D fallback.

## Files
- `index.html`, `styles.css`
- `src/app.js` — interface and authoring interactions
- `src/sample-scene.js` — layered SVG sample artwork
- `src/engine.js` — signal-chain orchestration
- `src/effects.js` — effect passes
- `src/looks.js` — effect definitions and looks
- `src/utils.js` — pixel and random utilities