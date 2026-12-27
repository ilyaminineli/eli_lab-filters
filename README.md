# ELI LAB FILTERS

A local-first, browser-native analog imaging laboratory. Open `index.html` in a modern browser; no build tool, package manager, backend or upload service is required.

## M0 foundation
- Local image import and generated sample scene.
- Wipe comparison, source/output views and PNG export.
- Non-destructive ordered effect chain with per-effect bypass and parameters.
- Film, lens, tape, CRT, sensor and camcorder OSD effect families.
- Four starting looks: Analog Looks, Night Camcorder, CRT Green, Expired 35mm.

## Engine model
Canvas 2D is the baseline pixel pipeline. A source image remains immutable and effects render in order through reusable offscreen buffers. Random texture stages use fixed seeds to keep still-image output reproducible.

## Current limitations
This is the initial functional scaffold, not yet a calibrated physical simulator. Current chromatic aberration and CRT curvature are approximations; tape chroma phase, true time-base correction, scanline timing and phosphor persistence require dedicated passes. The current OSD is a simple overlay. Video import and temporal processing are not in M0.

## Roadmap
- M1 optics / film: RGB channel displacement, lens distortion remap, highlight extraction and halation, calibrated grain, film response curves, gate weave.
- M2 tape: luma/chroma subcarrier model, chroma delay/bleed, horizontal sync instability, head switching, dropouts and interlacing.
- M3 CRT: geometric curvature remap, RGB phosphor triads, beam profile, persistence and bloom.
- M4 authoring: saved custom looks, seeded random variation and effect groups.
- M5 motion: video frames, temporal noise, tape instability and export.
- M6 acceleration: WebGL2 backend, masks and advanced compositing.

## Structure
`index.html`, `styles.css`, `src/app.js`, `src/engine.js`, `src/looks.js`.
