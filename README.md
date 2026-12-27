# ELI LAB FILTERS

A local-first, browser-native analog imaging laboratory. Open `index.html` directly in a modern browser (including from `file://`). Ordered classic scripts avoid local ES-module CORS restrictions. No build tool, package manager, local server, backend or external image service is required.

## Signal-lab architecture
1. **Scene graph** — independently toggleable SVG/image layers, opacity and blend order. *Paths Crossing — Station Study* combines SVG object layers and a procedural raster optical plate.
2. **Signal chain** — non-destructive ordered passes through reusable ping-pong buffers. Stages can be bypassed, reordered, inspected or removed.
3. **Look variation** — deterministic seeded variation; custom looks are saved locally in browser storage.

## M2 physical media profiles
Profile libraries are separate from processing code:
- **Film stocks:** neutral negative, daylight-negative-inspired, tungsten-negative-inspired, colour-reversal-inspired, portrait-negative-inspired and faded consumer colour.
- **Lens profiles:** neutral modern, vintage spherical, anamorphic, portrait swirl and wide-angle edge stretch.
- **Video standards:** NTSC VHS, PAL VHS and S-VHS/Y-C; the tape pass models simplified Y/C separation, bandwidth limits, chroma delay/bleed, phase error, line jitter, dropouts, tracking and head switching.
- **CRT profiles:** consumer television, studio monitor and arcade cabinet; aperture-grille, shadow-mask and slot-mask patterns.

## Typed material fields / numerical microscope
The independent material-field foundation uses typed `Float32Array` planes with explicit dimensions, channel semantics, representation and units. It supports scalar masks, luma-alpha, RGB and RGBA layouts, linear-radiance conversion, cloning, field-set validation and numerical inspection (finite/non-finite counts, channel ranges, alpha coverage and luminance statistics). A 24-megapixel allocation ceiling prevents accidental unbounded field allocation. The numerical core is loaded by the local app and has a Node built-in test suite: `node --test tests/*.test.mjs`.

Film, paper, copier and optical material profile libraries are versioned data, kept separate from effect execution. The separate material-process graph now models explicit representation transitions: linear radiance → negative density → paper reflectance → scanner-captured linear radiance, with an independent direct digital-to-paper path. Processes reject incompatible inputs, retain per-stage diagnostics and stop on non-finite output. This physical-material graph is a separate foundation from the legacy Canvas effect stack.

## Unified look contract and HENKEI workflow
Every preset has a local, deterministic preview recipe (kind, palette, seed) and one serializable effect chain. Preview thumbnails are generated locally, so no preset depends on remote image services. ELI_LOOK v1 JSON exports versioned effect descriptors with stable IDs, order, stage, enabled state, seed and parameters, plus preview metadata and HENKEI capability declarations. Unknown effect types are rejected on import rather than silently omitted.

HENKEI is the intended host workflow: FILTERS is a reference/preset authoring laboratory, not a second editor to embed. HENKEI's MATERIAL workspace should consume ELI_LOOK as native project effect descriptors through its existing render registry and shared ELIHK state. Current HENKEI analogue effect primitives can represent halation, light leak, gate weave, grain, haze, dust/scratches, scanlines and exposure line; lens, full film-stock response, tape, CCD, CRT, optical diffusion, surface grime and xerox algorithms require native registry implementations before their full looks can be imported without loss. Keep layer-local MATERIAL effects separate from future scene-level final-output finishing.

## Numerical correction / current limitations
The surface-grime noise field previously sampled image coordinates against the low-resolution grid dimensions. That produced out-of-range array reads, NaN pixel values and black output in looks using grime. The sampler now normalizes by full image dimensions and clamps its field coordinates. A 512×384 effect-level smoke test after the correction returned zero invalid values and zero black RGB channels. The black samples supplied during development were therefore a real defect, not a desired aesthetic.

The local look-card previews are still schematic art-direction thumbnails, not render-equivalent previews of the actual source and process chain. The next architecture should replace them with previews rendered through the actual recipe engine. HENKEI's process-graph proposal is documented in its repository at docs/MATERIAL_PROCESS_GRAPH.md. ELI_LOOK now exports HENKEI-style kebab-case type IDs, retains sourceType for FILTERS round-tripping, and labels compatibility status; pending-port stages must not be treated as implemented HENKEI renderers.

## M2.5 optical and surface emulation
Four dedicated stages make the reference-driven optical finish independently adjustable:
- **Highlight Halation:** extracts high-luminance regions, applies a soft highlight knee and composites three warm, multi-radius scattering layers. Film-stock halation can also invoke the same model at a restrained level.
- **Crisp Optical Diffusion:** blends a small-radius blurred image with retained high-frequency detail. Highlight protection prevents the entire image from becoming uniformly soft.
- **Surface Grime / Emulsion Dirt:** deterministic fine noise, low-frequency paper/fog mottling, dust, fibres, scratches, smudges and edge wear.
- **Photocopy / Toner Contours:** monochrome toner response with adjustable threshold, posterisation, edge ink, halftone, paper tone and ink density.

Three looks demonstrate the combinations: **HALATION / DARK SCAN**, **XEROX / DIRTY PAPER** and **SOFT / DIRTY NEGATIVE**. These are independent chain stages, not baked-in overlays.

## Effect families
- Photo: exposure / tone.
- Optics: lens remap, chromatic aberration, highlight halation, crisp diffusion, bloom and light leaks.
- Film: stock response, toe/shoulder, colour crossover, grain, gate weave, dust and scratches.
- Tape/video: simplified composite Y/C model, bandwidth, phase error, line jitter, dropouts and tracking.
- Display: CRT geometry, phosphor masks, scanlines, beam and bloom.
- Surface: fine noise, mottling, dust, fibres, smudges, scratches and edge wear.
- Print: paper response, photocopy contours, halftone, toner density and edge darkening.
- Overlay: camcorder OSD.

## Processing and limits
Canvas 2D is the baseline renderer. The original source remains unchanged. Every stage reads the previous pass and writes to an independent ping-pong buffer; full-resolution PNG export uses source dimensions. Stochastic stages use reproducible seeds.

The profile values are artistic approximations, not calibrated simulations of specific commercial media. Canvas 2D Gaussian blur and pixel passes are expensive at very large resolutions; the halation mask is downsampled before multi-radius scattering, but browser performance still needs benchmarking.

## Roadmap
- **M2.6 — Physical material graph:** typed float fields, explicit representation transitions, sensitometric film development, paper exposure, surface microstructure, xerographic generations and scanner capture. Acceptance requires deterministic process evaluation, strict input/output representation validation and finite-value diagnostics at every stage. Keep this graph separate from the legacy effect stack until its authoring workflow is ready.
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
- `src/material-profiles.js` — versioned film, paper, copier and optical materials
- `src/material-fields.js` — typed material planes and numerical microscope
- `src/material-processes.js` — representation-aware optical, film, paper, xerox and scanner process graph
- `src/utils.js` — pixel and random utilities
- `tests/material-fields.test.mjs` — numerical field validation tests
- `tests/material-processes.test.mjs` — material graph and process tests
- `tests/material-processes.test.cjs` — deterministic recipe, engine and microscope regression tests
- `tests/look-catalog.test.mjs` — preset domain and inspector contract tests
