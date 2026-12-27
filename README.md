# ELI LAB FILTERS

A local-first, browser-native analog, photographic and print-process laboratory. Open `index.html` directly in a modern browser, including from `file://`. No build tool, package manager, local server, backend or external image service is required.

## Product boundary

All foundation work currently lives in this repository: material fields, physical process operators, film/paper/ink profiles, graph validation, microscope, presets, previews and tests. HENKEI integration is explicitly deferred until this foundation is coherent and validated. The current `ELI_LOOK` JSON export is a future interchange contract only; this repository does not modify or depend on HENKEI at runtime.

## Catalogue audit

The current filter/operator inventory, duplication findings, preset mismatches and proposed canonical taxonomy are documented in [FILTER_CATALOGUE_AUDIT.md](docs/FILTER_CATALOGUE_AUDIT.md). C0 established the catalogue audit. C1–C7 now establish the execution-domain registry, canonical optical aliases, named spot-colour masters, distinct print workflows, integral instant-film layers, explicit toner/scanner stages and expanded film/paper structure. Legacy effect IDs remain importable; the remaining fidelity work is empirical calibration and acceptance review.

## Processing architecture

1. **Source / scene** — local images plus the editable *Paths Crossing — Station Study* sample scene. Source assets remain unchanged.
2. **Legacy Canvas effect chain** — lens, bloom, light leak, grain, sensor, tape, CRT and other image-space operations.
3. **Typed material process graph** — non-destructive operators with explicit input/output representations. Physical processes operate on linear radiance, negative density, paper reflectance and ink coverage rather than pretending all media are generic RGB overlays.
4. **Material microscope** — displays the actual source and every intermediate material field with thumbnails, numeric ranges, alpha statistics and finite-value health.
5. **Output** — Canvas 2D preview and full-source-resolution PNG export.

Legacy Canvas effects and physical material operators can coexist in the ordered chain. When the chain crosses from a typed material field to a legacy RGB effect, the field is explicitly rendered back to Canvas. A later material operator starts from a new linear-radiance field. Incompatible process order is rejected.

## Typed material representations

`src/material-fields.js` defines validated Float32 fields, semantic channel layouts, representations, units, alpha policy, bounded allocation and microscope inspection.

| Representation | Meaning |
|---|---|
| `linear-radiance` | Scene-linear light before display encoding |
| `negative-density` | Developed photographic film density |
| `paper-reflectance` | Paper and print reflectance |
| `ink-coverage` | Five-channel cyan, magenta, yellow, black and alpha coverage |

Interactive rendering retains only the current full-resolution field plus bounded visual snapshots (384 px maximum side) for earlier microscope stages. Numeric diagnostics are computed on the original full-resolution fields before compaction. The standalone process evaluator can retain full intermediates for tests. Fields are runtime resources, not serialized presets or project state. A 24-megapixel ceiling and 256 MB per-field allocation budget prevent uncontrolled field allocation.

## Physical process operators

`src/material-processes.js` currently provides:

| Operator | Transfer |
|---|---|
| Optical halation | Linear highlight extraction → multi-scale, profile-weighted optical scatter |
| Crisp diffusion | Linear-light point-spread approximation → highlight-dependent veil and detail retention |
| Film development | Linear radiance → sensitometric negative density, base fog and correlated grain |
| Negative-to-paper print | Negative density → paper exposure response and reflectance |
| Integral instant-film exposure / reveal | Linear radiance → explicit dye/developer/opacifier/receiver layer stack → paper reflectance |
| Direct digital-to-paper approximation | Linear radiance → simplified direct paper reflectance transfer |
| Electrophotographic toner transfer | Linear radiance → photoconductive exposure, latent image, developer, toner deposition and fusing → paper reflectance |
| Paper surface | Paper reflectance → fibre, tooth and directional microstructure |
| CMYK separation | Linear radiance → independent cyan, magenta, yellow and black plate coverage plus preserved alpha |
| Spot-colour master generation | Linear radiance → named, independently editable spot-colour coverage masters with preserved alpha |
| Offset / risograph / stencil transfer | Named masters or CMYK plates → process-specific screened, registered ink deposition → paper reflectance |
| Registered CMYK print transfer | CMYK+A → rotated geometric AM dots or seeded FM microdots, independent plate registration, ink trapping, edge spread, spectral absorption and substrate scatter |
| Xerox generation | Paper reflectance → scanner MTF, feed registration, morphological toner growth and cumulative copy degradation with per-generation microscope metrics |
| Scanner optics and sampling | Paper reflectance → MTF filtering, resolution sampling, shading and read-noise field |
| Scanner capture | Paper reflectance → channel-adjusted scanner linear radiance |

Every process declares its required input and output representation. Random operators use explicit seeds. Non-finite output stops the chain and is reported rather than silently becoming black pixels.

## Profile libraries

`src/material-profiles.js` keeps materials separate from operators: six film response profiles, five paper stocks, three optical systems, three print systems (risograph, sheet-fed offset and stencil duplicator) and three xerographic machine profiles. These are versioned, editable data records.

Names such as 250D-inspired, 500T-inspired and E-6-inspired are art-direction approximations, not calibrated emulations of proprietary stocks. The profiles are ready for empirical refinement; they are not presented as measured manufacturer curves.

## Current material recipes

The still-image/print looks now use physical process chains:

- **35MM NEGATIVE / RC GLOSS** — optical scatter → film development → paper exposure → scanner.
- **EXPIRED C41 / WARM FIBRE PRINT** — elevated base fog and colour sensitivity → fibre paper → scanner.
- **INTEGRAL FILM / INSTANT PRINT** — dye-image formation → developer/opacifier/receiver layer stack → integral diffusion transfer and reveal → optical scan.
- **OPTICAL HALATION / NEGATIVE SCAN** — multi-scale halation → highlight-dependent diffusion → negative and paper transfer.
- **XEROX / THIRD-GENERATION COPY** — electrophotographic exposure and toner fusing → paper surface → three successive copier generations → optical scan.
- **RISOGRAPH / THREE-PLATE** — three named spot-colour masters → independent master registration and halftone → ink absorption and paper surface → optical scan.
- **OFFSET / FOUR-COLOUR PROCESS** — CMYK separation → dedicated offset screening, tight registration and trapping on coated stock.
- **STENCIL / SPOT-INK DUPLICATOR** — named spot master → coarse stochastic stencil transfer, loose registration and absorbent stock.
- **SILVER GELATIN / MATTE COTTON** — panchromatic negative → matte cotton paper → scanner.

Night camcorder, PAL home video and CRT looks remain in the earlier Canvas effect model. A full temporal tape/CRT simulation is not claimed yet.

Preset cards render thumbnails through the actual process chain at thumbnail resolution; they are not hand-drawn stand-ins or remote images. Changing the source regenerates the thumbnails.

### Print-fidelity acceptance

`tests/fixtures/print-reference-chart.json` is a deterministic 12-patch reference target containing paper white, rich black, CMY primaries, RGB overprints, neutral patches, fine bars and a hard edge. `tests/print-fidelity.test.mjs` checks plate separation, geometric/stochastic screen texture, deterministic seeds, wet-on-wet trapping, local edge growth, coated/uncoated absorption, alpha and finite-value health. The fixture is intended to become the stable baseline for future scan-derived reference targets.

The print transfer uses rotated screen coordinates per plate, independent registration offsets, a circular AM dot cell with antialiased edges and a seeded spatial FM threshold field. Overprint transfer efficiency and compensation are separate controls. Paper profiles provide ink absorption, lateral spread and subsurface-scatter coefficients; these remain art-directed approximations pending measured paper/ink references.


## Material microscope

The microscope exposes the original input and each real intermediate stage. Interactive previews are bounded snapshots, while the reported numeric statistics are computed from full-resolution data. It reports:
- representation, dimensions and channel count;
- per-channel minimum, maximum and mean;
- luminance distribution;
- alpha minimum, maximum, mean and transparent-pixel count;
- non-finite value count and validity;
- a thumbnail generated from the field data itself.

This diagnostic path was added after the earlier grime sampler produced invalid values that appeared as black output. The corrected sampler is guarded, and the material graph stops on non-finite field output.

## Material comparison and image import

The source/output wipe is aligned to the actual `object-fit: contain` image rectangle inside the preview frame. Its draggable pointer mapping excludes letterbox margins, and resize events recompute the contained viewport. This keeps the wipe position visually attached to image pixels for tall, wide and responsive previews.

The output and comparison canvases are resized to the imported source's actual backing dimensions whenever a new source is loaded. Local image import prefers `createImageBitmap` with EXIF orientation normalization, falls back to the browser Image decoder, validates decoded dimensions, closes temporary bitmaps and resets the file input so the same image can be imported again. Large sources are retained at original dimensions, but typed material fields currently enforce the documented 24-megapixel allocation ceiling.

## Material provenance and genealogy

The **MATERIAL HISTORY** panel records committed transfers as a directed artifact graph:
- one immutable source root, identified by a bounded sampled fingerprint plus exact dimensions;
- named branches with explicit root and head artifact IDs;
- committed transfer artifacts containing a versioned snapshot of the ordered process recipe, enabled states, parameters, process versions, deterministic seeds, output representation and microscope diagnostics;
- lineage traversal, replay, branch-from-any-generation and A/B comparison against any historical artifact.

The graph stores process descriptors and compact diagnostics, **not full-resolution output images or typed-array fields**. Selecting or branching from an earlier artifact reconstructs it by replaying its lineage from the unchanged source with the recorded engine seed and per-stage seeds. This trades some replay time for bounded memory and a reproducible history. The original input is never mutated.

History is automatically stored in browser local storage by source fingerprint. It can also be exported as ELI_MATERIAL_HISTORY v1 JSON and imported only when the same source image (matching fingerprint and dimensions) is loaded. The history document does not embed the source image; keep the original file. The fingerprint is a bounded identity guard, not a cryptographic checksum.

A transfer becomes part of the genealogy only when **COMMIT AS ARTIFACT** is used. Editing sliders and previewing a chain does not create history nodes. Branching from an older node creates a new branch instead of rewriting later artifacts on the existing branch.

## Local development and tests

No installation is required for the application. Open `index.html` in a modern browser.

With Node.js 22 or later, run the browser-independent numerical and graph tests:

```sh
node --test tests/*.test.mjs tests/*.test.cjs
```

The GitHub Actions workflow also checks JavaScript syntax for all source files.

## Current limits

The models are physical-process approximations, not a laboratory-calibrated simulator. Full spectral radiometry, measured film sensitometry, emulsion clump statistics, paper gloss/specular response, calibrated DPI halftone rasterisation, toner electrostatics, time-dependent ink trapping/drying, true optical PSF measurement and scanner MTF are still future fidelity work. The current trapping and paper-absorption models are deterministic first-order approximations, not measured press profiles. Canvas 2D and typed arrays remain the current execution backend; full-resolution 4K performance still needs benchmarking.

## Roadmap

1. **Physical fidelity** — measured film/paper curves, improved optical PSFs, grain covariance, plate transfer and edge trapping.
3. **Material microscope** — selectable intermediate planes, per-generation Xerox history and deeper source/alpha diagnostics.
4. **Temporal media** — frame clock, film gate movement, persistent tape dropouts, interlaced fields and CRT phosphor persistence.
5. **Authoring** — nested process groups, graph editing, profile management, masks and recipe inheritance/blending.
6. **Motion and output** — frame-aware rendering, sequences and browser-side export.
7. **Acceleration** — WebGL2 backend with Canvas 2D fallback, without changing process descriptors.

## Files

- `index.html`, `styles.css` — local application shell and layout
- `src/app.js` — preview, chain editor, recipe library and microscope
- `src/engine.js` — legacy and material stages in one ordered chain
- `src/material-fields.js` — typed field contracts and numerical inspection
- `src/material-processes.js` — physical-process registry and evaluators
- `src/material-profiles.js` — versioned film, paper, optical, print and copier profiles
- `src/looks.js` — preset recipes and stage parameter schemas
- `src/filter-registry.js` — execution domains, canonical concept aliases and picker grouping
- `src/effects.js` — legacy Canvas effect operators
- `src/profiles.js` — legacy video, lens and CRT profiles
- `src/sample-scene.js` — editable sample artwork
- `tests/` — field, graph, recipe and process regression tests
- `docs/PHYSICAL_PROCESS_GRAPH.md` — architecture and fidelity roadmap
