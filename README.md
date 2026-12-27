# ELI LAB FILTERS

A local-first, browser-native analog imaging laboratory. Open `index.html` directly in a modern browser (including from `file://`). Ordered classic scripts avoid local ES-module CORS restrictions. No build tool, package manager, local server, backend or external image service is required.

## Signal-lab architecture
1. **Scene graph** — independently toggleable SVG/image layers, opacity and blend order. *Paths Crossing — Station Study* combines SVG object layers and a procedural raster optical plate.
2. **Signal chain** — non-destructive ordered passes through reusable ping-pong buffers. Stages can be bypassed, reordered, inspected or removed.
3. **Look variation** — deterministic seeded variation; custom looks are saved locally in browser storage.

## M2 physical media profiles
Profile libraries are separate from processing code:
- **Film stocks:** neutral negative, daylight-negative-inspired, tungsten-negative-inspired, colour-reversal-inspired, portrait-negative-inspired and faded consumer colour. Profiles modify shadow/midtone/highlight crossover, contrast, saturation, grain response and halation contribution.
- **Lens profiles:** neutral modern, vintage spherical, anamorphic, portrait swirl and wide-angle edge stretch. Profiles contribute lens distortion, radial chromatic displacement, coma-like edge displacement, vignetting and horizontal streak flare.
- **Video standards:** NTSC VHS, PAL VHS and S-VHS/Y-C. Tape processing now includes luma/chroma separation, low-bandwidth chroma filtering, chroma delay/bleed, phase error, line-dependent time-base instability, tracking, dropouts and head switching.
- **CRT profiles:** consumer television, studio monitor and arcade cabinet; each combines curvature, bloom, scanline, phosphor and gamma characteristics. Aperture-grille, shadow-mask and slot-mask patterns are selectable.

These are artistic, profile-driven approximations rather than calibrated emulations of named commercial film stocks, lenses, tape decks or CRT models.

## Effect families
- Photo: exposure / tone.
- Optics: profile-driven lens remap, chromatic aberration, vignette, softness, highlight diffusion and light leaks.
- Film: stock response, toe/shoulder, colour crossover, grain, halation, gate weave, dust and scratches.
- Tape/video: simplified composite Y/C model, bandwidth limits, phase error, line jitter, dropouts, tracking and head switching.
- Display: CRT geometry, phosphor masks, scanlines, beam and bloom.
- Print: paper tint, dot gain, ink density and edge darkening.
- Overlay: camcorder OSD.

## Browser runtime
Canvas 2D is the baseline renderer. The original source remains unchanged. Every stage reads the previous pass and writes to an independent ping-pong buffer; full-resolution PNG export uses source dimensions. Stochastic stages use reproducible seeds.

## Roadmap
- **M3 — Temporal media:** frame clock, frame-to-frame film gate movement, tape time-base drift, dropout persistence, interlaced fields and CRT phosphor persistence.
- **M4 — Authoring:** effect groups, masks, keyable parameters, preset import/export and advanced scene compositing.
- **M5 — Motion:** video source, temporal simulation and browser-side export.
- **M6 — Acceleration:** WebGL2 renderer backend with Canvas 2D fallback.

## Files
- `index.html`, `styles.css`
- `src/app.js` — interface and authoring interactions
- `src/sample-scene.js` — layered SVG sample artwork
- `src/engine.js` — signal-chain orchestration
- `src/effects.js` — effect passes
- `src/looks.js` — looks and control definitions
- `src/profiles.js` — media profile libraries
- `src/utils.js` — pixel and random utilities
