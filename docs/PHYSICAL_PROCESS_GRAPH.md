# ELI LAB FILTERS — Physical Process Foundation

**Status:** Active foundation work inside this repository only.  
**Runtime:** Local-first HTML / CSS / JavaScript / Canvas 2D; no server or build step.  
**Integration policy:** All process fields, operators, recipes, tests and authoring work remain isolated in `eli_lab-filters` until this foundation is coherent and validated. HENKEI integration is a final-stage task, not part of the current implementation.

## 1. Design goal

The target is not a collection of loosely related "retro" overlays. It is a modular material-imaging laboratory that approximates the physical history of an image as it passes through optics, film, photographic paper, ink/toner, reprographic devices and scanners.

A process should model a cause and preserve the intermediate state needed by the next process. RGB is the display/output representation, not the universal internal model.

The current implementation is a practical first-order model, not a calibrated scientific simulator. Profile curves, paper response and ink absorption are art-direction starting points. They are deliberately data-driven so they can be measured, compared and refined without rewriting operators.

## 2. Typed material fields

`src/material-fields.js` owns the representation contract.

Every field declares:
- width and height (positive safe integers; 24-megapixel ceiling and 256 MB per-field budget);
- one to five channels with explicit channel names;
- representation and physical-ish units;
- numeric range and optional alpha channel;
- Float32 storage and immutable-by-convention process outputs.

Current representations:

| Representation | Meaning | Channel layout |
|---|---|---|
| `linear-radiance` | Scene-linear light before display encoding | RGBA |
| `negative-density` | Developed film optical density | RGB density + alpha |
| `paper-reflectance` | Light reflected by paper/print | RGB reflectance + alpha |
| `ink-coverage` | Separated print plate coverage | Cyan, magenta, yellow, black and alpha (CMYK+A) |

Interactive rendering retains only the current full-resolution field. Earlier stages are stored as bounded microscope snapshots (maximum side 384 px), while their numeric diagnostics are calculated from the full-resolution field before compaction. The standalone graph evaluator can retain full intermediates for tests and controlled inspection. Process descriptors and profile references are persistent data; typed-array planes and Canvas objects are runtime resources and are never serialized into a look or project document.

sRGB decoding/encoding is explicit. Alpha is retained through every currently implemented photographic and print transfer.

## 3. Process contracts

`src/material-processes.js` owns the process registry and the typed graph validator. Each node declares its input representation and output representation. Incompatible order is rejected before execution; the engine does not silently guess a conversion.

Current process sequence:

| Operator | Input | Output | Model |
|---|---|---|---|
| `optical-halation` | linear-radiance | linear-radiance | Highlight extraction and three-scale Gaussian scatter with optical-profile spectral weighting |
| `crisp-diffusion` | linear-radiance | linear-radiance | Reduced-resolution optical point-spread approximation, highlight-dependent veil and restrained detail retention |
| `film-develop` | linear-radiance | negative-density | Per-layer sensitivity, exposure, toe/shoulder response, base fog and correlated coarse/fine grain |
| `silver-gelatin-print` | negative-density | paper-reflectance | Negative transmission, paper exposure response, density curve and paper white point |
| `digital-to-paper` | linear-radiance | paper-reflectance | Direct ink/toner coverage transfer to a specified substrate |
| `paper-surface` | paper-reflectance | paper-reflectance | Low/mid-frequency fibre variation, tooth and directional surface texture |
| `ink-separation` | linear-radiance | ink-coverage | CMYK separation with independent C/M/Y/K planes and preserved alpha |
| `risograph-transfer` | ink-coverage | paper-reflectance | Four independent registration transforms; rotated circular AM dot cells or seeded spatial FM microdots; dot gain; sequential overprint transfer efficiency and compensation; edge growth; spectral ink absorption; substrate scatter |
| `xerox-generation` | paper-reflectance | paper-reflectance | Scanner-density threshold, toner coverage, edge spread, background lift, generation-specific noise and repeated copy degradation |
| `scanner-capture` | paper-reflectance | linear-radiance | Per-channel gain, exposure and sensor noise on a flatbed-capture path |

The graph may be interleaved with the legacy Canvas 2D effect chain. When a legacy RGB effect follows a material process, the active material representation is explicitly rendered back to a Canvas image; a subsequent material stage starts a fresh linear-radiance field from that image. The conversion is visible in the resulting stage history, rather than hidden inside a process operator.

### 3.1 Print-transfer model

The print operator now evaluates each plate independently. AM screening uses a rotated periodic cell per plate with antialiased circular dot geometry; near-solid cells close toward a square fill to avoid persistent pinholes. FM screening uses a seeded, spatially correlated threshold field rather than independent per-pixel white noise. Plate phase and source registration are kept separate, so angle and displacement remain inspectable.

Wet-on-wet trapping is modeled as sequential transfer efficiency over prior deposited plates, with a separate compensation control. Edge interaction expands screened ink masks locally before overprint evaluation. Paper profiles contribute spectral ink-absorption multipliers, lateral spread and a bounded subsurface-scatter term. These coefficients are deterministic approximations, not calibrated press measurements or time-dependent ink-drying simulation.

`tests/fixtures/print-reference-chart.json` defines the reference target; `tests/print-fidelity.test.mjs` covers process primaries, K generation, AM/FM texture, deterministic output, trapping monotonicity, local edge spread, substrate differences, alpha and numerical health. The chart deliberately includes both flat patches and spatial features so a future measured scan can replace or augment the synthetic reference without changing the acceptance interface.

## 4. Profiles are not effects

`src/material-profiles.js` contains versioned data-only profiles:
- film materials: daylight colour negative, tungsten negative, expired consumer negative, reversal-inspired, integral instant and panchromatic silver-gelatin negative;
- paper materials: resin-coated colour gloss, warm fibre silver gelatin, matte cotton rag, uncoated newsprint and office copier stock;
- optical systems: coated spherical, uncoated vintage and weak diffusion;
- print systems: three-colour risograph, offset CMYK and stencil duplicator;
- xerographic machines: first/second generation copier and low-cost copy shop.

A profile describes a material/device response. An operator evaluates that response. A recipe composes operators and references profiles. This separation is mandatory for future profile measurement and calibration.

Profile labels that mention known photographic families are **inspired approximations**, not claims of exact proprietary stock emulation. The current curves are not laboratory-measured characteristic curves.

## 5. Microscope and numerical health

The app's MATERIAL MICROSCOPE reports the source field and every material-stage output. Each record includes:
- representation, dimensions and channel count;
- finite/non-finite counts;
- per-channel min/max/mean;
- luminance range and mean;
- alpha range, mean and transparent-pixel count;
- a thumbnail rendered from the actual intermediate field.

Invalid output stops the process chain with a visible error. The source canvas is not mutated. The microscope is based on the same field data used by the process evaluator; it is not a decorative histogram or a separate approximate renderer.

## 6. Current look library

Still-image and print looks now use the physical process nodes:
- 35MM NEGATIVE / RC GLOSS;
- EXPIRED C41 / WARM FIBRE PRINT;
- INTEGRAL FILM / INSTANT PRINT;
- OPTICAL HALATION / NEGATIVE SCAN;
- XEROX / THIRD-GENERATION COPY;
- RISOGRAPH / THREE-PLATE;
- OFFSET / FOUR-COLOUR PROCESS;
- STENCIL / SPOT-INK DUPLICATOR;
- SILVER GELATIN / MATTE COTTON.

The camcorder and CRT looks remain on the earlier video/display operators. Their temporal realism is a separate task; they are not claimed to simulate a fully calibrated tape transport or phosphor persistence model.

Preset thumbnails are rendered from the current source through the actual preset chain at thumbnail resolution. They are no longer hand-drawn placeholder cards. Changing the source regenerates the previews.

## 7. Determinism, safety and performance

- Random operators derive their state from explicit seeds and stage identity.
- Intermediate fields are size-limited; blur/scatter and xerox auxiliary buffers are downsampled to bounded working dimensions.
- Field validation checks channel layout, alpha index, dimensions and typed-array length.
- Every completed node is inspected for finite values before later stages can consume it.
- All implemented material outputs preserve source alpha.
- Tests cover representation transitions, invalid node order, film density monotonicity, CMYK plate separation and K generation, print inversion, registered halftone transfer, copier-generation accumulation, scanner channel gains, alpha preservation, deterministic output and finite-value failure reporting.

Canvas 2D and typed arrays remain the current baseline. The blur kernels, grain and print response are deliberately modest first-order models. Full spectral radiometry, measured film characteristic curves, paper gloss/specular response, subpixel plate rasterisation, real halftone screening at calibrated DPI, toner electrostatics, fibre geometry and scanner MTF are not yet implemented. The renderer must not claim those capabilities until they have dedicated models and tests.

## 8. Next foundation stages

1. Add more print-transfer operators: measured halftone geometry, independent spot-ink profiles, edge trapping and paper absorption calibration.
2. Improve film grain from correlated noise toward exposure-dependent clumped grain and channel/layer covariance.
3. Add optical PSF presets with measured blur/scatter kernels and chromatic spread, then compare with actual reference scans.
4. Make every preset's intermediate graph inspectable and editable, including generation-by-generation xerox history.
5. Add temporal material fields only after the still-image field contracts and numerical tests are stable.
6. Complete the FILTERS foundation, documentation and reproducible acceptance fixtures before any HENKEI integration work begins.

## 9. HENKEI boundary

For now, this repository owns the entire foundation: physical profile data, field representations, process operators, graph validation, microscope, presets, preview rendering and tests. The existing `ELI_LOOK` export is only a future interchange contract. Do not modify HENKEI, port code there, or treat a compatible type name as an implemented HENKEI renderer during this phase.

Only after FILTERS is coherent and validated should the final integration task map these process descriptors to HENKEI's canonical renderer and ELIHK project model.

## 8. Material history and artifact genealogy

The user-facing history is a directed artifact graph, not a flat undo list. A single immutable source root can have multiple named branches; each committed artifact records its parent artifact, branch, process recipe snapshot, renderer seed, output representation and compact numerical diagnostics. The same source image may therefore produce multiple physical histories without destroying or flattening prior work.

History is committed explicitly from the active MATERIAL process chain. Parameter previews are not history events. Selecting an old artifact for comparison replays its lineage in an isolated renderer. Continuing from an old artifact creates a new branch, preserving descendants and branch heads on the original history.

The persisted ELI_MATERIAL_HISTORY v1 document contains no source pixels, Canvas objects, ImageData or Float32 planes. It stores a bounded sampled source fingerprint and exact dimensions to prevent accidentally applying history to another loaded image. Full-resolution intermediate outputs are reconstructed by replaying recipes from the immutable original source, using the recorded engine seed and per-stage seed values. Browser local storage is keyed by the source fingerprint; JSON export/import supports moving history metadata between sessions when the original source is available.

The bounded fingerprint is an identity guard, not cryptographic provenance. It samples a fixed 96×96 representation plus original dimensions. Long-term archival manifests may later add a cryptographic source digest computed during explicit project packaging, without forcing large memory allocations during every preview.

Acceptance tests cover source matching, deterministic recipe metadata, parent lineage, branching without rewriting existing heads, cycle/parent validation, JSON round-trip and branch ownership. UI acceptance additionally requires replayed historical output to match a fresh render of the same source and recipe; this should remain in the full-browser acceptance suite.
