# Filter Catalogue Audit — C0

**Status:** audit complete; no operator or preset implementation changed in C0.  
**Audited ref:** `main`, commit `6376811f7b4cc07da0fe858119f934ac5ddd994f`.  
**Scope:** `src/looks.js`, `src/effects.js`, `src/material-processes.js`, `src/material-profiles.js`, `src/engine.js`, `src/app.js`, current presets and process tests.

This document is an implementation audit, not a claim of laboratory calibration. "Physical" means the operator has a material-domain contract and explicit transfer model; it does not imply measured accuracy.

## 1. Executive findings

1. The catalogue currently mixes two execution domains: legacy Canvas/RGB effects and typed material-field processes. The UI presents them in one process picker, so users can mistake a stylized image effect for a physical process.
2. Two clear duplicate pairs exist: legacy `halation` vs material `optical-halation`, and legacy `diffusion` vs material `crisp-diffusion`. They should converge on one optical concept each, with legacy compatibility retained during migration.
3. `bloom` and halation are related but not duplicates: bloom is a display/digital highlight effect; halation is optical energy scatter in an imaging system.
4. `film` and `film-develop` overlap in subject but not execution semantics: one modifies display RGB; the other converts linear radiance to negative density. Preserve the distinction until the legacy film look is explicitly demoted to a finishing effect.
5. `print` and `xerox` are generic legacy stylizers. They overlap conceptually with typed paper/print/reprography operations but are not equivalent implementations. Keep them under a clearly labelled creative/legacy group during migration; do not present them as physical process stages.
6. The typed print transfer is materially more developed than most other operators, but its current universal CMYK transfer is not an adequate model for every named printing process.
7. Several preset descriptions overstate process fidelity. The most concrete mismatches are integral instant film, three-colour risograph, and spot-colour stencil duplication.

## 2. Execution-domain registry

### Typed material processes

All entries below are registered in `src/material-processes.js`.

| ID | Input → output | Current implementation | Maturity / caveat |
|---|---|---|---|
| `optical-halation` | linear-radiance → linear-radiance | Highlight extraction, reduced-resolution multiscale blur/scatter, optical profile weighting | Useful first-order optical model; not a measured PSF or full spectral energy transport |
| `crisp-diffusion` | linear-radiance → linear-radiance | Linear-light blur/veil with highlight and detail controls | First-order diffusion approximation; distinct from display bloom, but overlaps legacy diffusion |
| `film-develop` | linear-radiance → negative-density | Profile sensitometry, channel response, fog/density, grain | Strong conceptual foundation; profiles are authored approximations, not measured stock curves or full chemistry |
| `silver-gelatin-print` | negative-density → paper-reflectance | Negative exposure response and paper profile transfer | Models a negative-to-paper transfer; does not yet model all wet-lab chemistry or optical enlarger behaviour |
| `digital-to-paper` | linear-radiance → paper-reflectance | Direct tonal/gamma/density transfer using paper response | Too generic to claim toner deposition; should be renamed/reworked as a generic digital-to-paper transfer until a real toner path exists |
| `ink-separation` | linear-radiance → ink-coverage (C/M/Y/K/A) | Basic subtractive separation and configurable black generation | Useful plate-generation primitive; lacks full colour management, ink limits and advanced GCR/UCR |
| `risograph-transfer` | ink-coverage (C/M/Y/K/A) → paper-reflectance | Four plate masks, AM/FM screening, offsets, trapping, edge spread, absorption and scatter | Detailed transfer approximation, but currently processes four plates even for the three-colour risograph profile; not a true spot-master workflow |
| `paper-surface` | paper-reflectance → paper-reflectance | Profile-weighted low/high-frequency noise, directional modulation | Currently a reflectance perturbation, not geometric fibre/relief, specular gloss or measured surface BRDF |
| `xerox-generation` | paper-reflectance → paper-reflectance | Per-generation feed variation, scanner MTF approximation, toner growth, noise and metrics | Most developed reprographic operator; still lacks explicit charging, latent-image formation, developer and fuser stages |
| `scanner-capture` | paper-reflectance → linear-radiance | RGB channel gains, exposure and sensor noise | Currently mostly a channel-adjusted capture transform; lacks a distinct optical MTF, sampling grid, shading and calibration pipeline |

### Legacy Canvas effects

These are registered in `src/looks.js` as non-material effects and executed through `src/effects.js`.

| ID | Current role | Audit decision |
|---|---|---|
| `exposure` | RGB brightness, contrast and saturation | Keep as digital tone/colour adjustment; not a physical exposure simulation |
| `lens` | Geometric distortion, chromatic displacement, vignette, softness and profile behaviour | Keep as image-space lens approximation; eventually split optical image formation from finishing corrections |
| `film` | RGB stock curves, grain, colour shifts, fade and halation-like controls | Keep temporarily for compatibility; demote to legacy film-look/finishing effect and remove overlapping physical controls as typed film matures |
| `bloom` | Digital highlight glow | Keep as display/digital bloom; do not merge with optical halation |
| `lightLeak` | Procedural coloured flare/leak overlay | Keep as creative light-leak effect; not a general optical flare model |
| `gate` | Film-gate weave, dust and scratches | Keep; separate temporal gate motion from static damage when frame processing arrives |
| `tape` | Composite/VHS chroma, luma, tracking, jitter, dropout and time-base effects | Keep as temporal-video family; still-image use is a spatial approximation |
| `sensor` | CCD/camcorder noise, smear, interlace and highlight streak | Keep as legacy capture effect; later distinguish sensor exposure/readout from video encoding |
| `crt` | CRT curvature, scanlines, mask, beam, bloom and phosphor controls | Keep as display simulation; temporal phosphor persistence is not yet implemented |
| `print` | Generic paper/dot-gain/ink-density/edge-darkening controls | Deprecate as an ambiguous physical-sounding generic print filter; retain a compatibility alias only if existing user looks require it |
| `osd` | Camcorder on-screen display overlay | Keep as overlay utility, not a material process |
| `halation` | RGB highlight halo with threshold, strength, radius and warmth | Duplicate concept with `optical-halation`; migrate presets/looks to the typed operator and retain legacy alias only for old saved looks |
| `diffusion` | RGB softness/clarity/highlight-protection effect | Duplicate concept with `crisp-diffusion`; migrate to one optical diffusion family |
| `grime` | Procedural surface/emulsion dirt, dust, fibres, scratches and wear | Keep as creative damage generator; separate deposited contamination from substrate microstructure in a later material model |
| `xerox` | Threshold/posterize/edge ink/halftone/paper tint photocopy look | Keep only as a stylized legacy photocopy effect; typed `xerox-generation` owns physical copy-generation simulation |

## 3. Duplicate and overlap register

| Pair / group | Relationship | Decision |
|---|---|---|
| `halation` + `optical-halation` | Same named optical phenomenon; different RGB vs linear-radiance implementations | **Consolidate concept and UI entry.** Typed operator is canonical; legacy ID remains a migration alias until saved-look compatibility is covered |
| `diffusion` + `crisp-diffusion` | Same optical diffusion concept, different domains | **Consolidate concept and UI entry.** Typed operator is canonical; legacy ID remains a migration alias |
| `bloom` + halation | Similar visual result, different physical origin | Keep separate: digital/display bloom vs optical halation |
| `film` + `film-develop` | Same broad subject, different transfer semantics | Keep separate temporarily; rename legacy effect as film-look/finishing and progressively move emulsion controls into film profiles |
| `print` + `silver-gelatin-print` + `digital-to-paper` | Broad naming overlap, distinct transfer paths | Deprecate generic `print`; preserve negative exposure and direct digital paper transfer as separate processes |
| `xerox` + `xerox-generation` | Same reproduction subject, stylized RGB vs paper-generation model | Typed generation is canonical physical path; legacy xerox remains explicitly stylized |
| `sensor` + `scanner-capture` | Both are capture imperfections, but camera sensor vs reflective-media scanner | Keep separate; later factor shared sensor primitives without conflating capture systems |
| `lens` + `optical-halation` + `crisp-diffusion` | Components of an imaging optical system | Keep as separate stages, but move toward a coherent optical-system group and shared profile model |
| `grime` + `paper-surface` | Both alter surface appearance | Keep separate: contamination/damage vs substrate microstructure; future material contamination should have explicit deposited-material semantics |

## 4. Profile library audit

| Profile collection | Count | Intended ownership | Finding |
|---|---:|---|---|
| Film materials | 6 | `film-develop` | Six useful response starting points; not calibrated film stocks. Integral instant profile is currently only a tonal response profile, not a full integral-film process |
| Paper materials | 5 | Paper print, direct transfer, surface and copier stages | Useful material descriptors, but shared fields currently serve several different transfer models; gloss/specular response and measured surface data are absent |
| Optical materials | 3 | `optical-halation` | Coated lens, uncoated vintage and weak diffusion are not fully orthogonal categories: lens construction and diffusion filtration should eventually be separate profile dimensions |
| Print systems | 3 | `risograph-transfer` | Riso, offset and stencil are represented by one transfer engine with different coefficients. This is a profile variation, not three fully distinct process models |
| Xerox machines | 3 | `xerox-generation` | Three parameter sets for copier behaviour; useful variations, not three independently modelled machine architectures |

## 5. Preset recipe audit

| Preset ID / name | Current chain | Finding / required correction |
|---|---|---|
| `analog-portrait` — 35MM NEGATIVE / RC GLOSS | Halation → diffusion → film develop → silver-gelatin print → paper surface → scanner | Coherent negative-to-paper sequence; keep as baseline acceptance recipe |
| `camcorder-night` — NIGHT CAMCORDER | Exposure → lens → sensor → tape → OSD | Coherent legacy video look; not a full temporal recording simulation |
| `crt-green` — CRT GREEN | Exposure → CRT → legacy film | Display plus film-look finish; clarify whether this represents CRT capture or merely CRT rendering |
| `expired-35mm` — EXPIRED C41 / WARM FIBRE PRINT | Halation → film develop → silver-gelatin print → paper surface → scanner | Coherent approximation; profile values remain art-directed |
| `instant-print` — INTEGRAL FILM / INSTANT PRINT | Halation → integral-film profile in film-develop → silver-gelatin print → paper surface → scanner | **Process mismatch.** Integral instant film should not be represented as generic negative development followed by silver-gelatin paper printing. Requires dedicated integral-film process |
| `pal-home-video` — PAL HOME VIDEO | Exposure → sensor → tape → OSD | Coherent legacy video look; temporal PAL field/chroma timing is not fully modelled |
| `arcade-crt` — ARCADE CRT | Exposure → CRT | Coherent display look; not display capture or temporal phosphor simulation |
| `halation-scan` — OPTICAL HALATION / NEGATIVE SCAN | Halation → diffusion → film develop → silver-gelatin print → paper surface → scanner | Name says negative scan but recipe includes paper printing; rename to reflect print-and-scan or provide a true negative-scan branch |
| `xerox-dirty-paper` — XEROX / THIRD-GENERATION COPY | Digital-to-paper → paper surface → 3 copier generations → scanner | Plausible copy-generation chain; direct digital transfer is currently not explicit toner deposition |
| `risograph-three-plate` — RISOGRAPH / THREE-PLATE | CMYK separation → four-plate transfer → paper surface → scanner | **Structural mismatch.** Current transfer outputs four plates; a true three-master process needs named spot-colour masters, not CMYK+A |
| `offset-cmyk` — OFFSET / FOUR-COLOUR PROCESS | CMYK separation → four-plate transfer → paper surface → scanner | Most coherent print preset; still first-order, art-directed press model |
| `stencil-duplicator` — STENCIL / SPOT-INK DUPLICATOR | CMYK separation → four-plate FM transfer → paper surface → scanner | **Structural mismatch.** Spot-ink duplicator needs one or more independently defined spot-colour masters, not an automatic four-colour separation |
| `soft-dirty-negative` — SILVER GELATIN / MATTE COTTON | Diffusion → film develop → silver-gelatin print → paper surface → scanner | Coherent monochrome approximation; paper profile is matte cotton, but the print operator is named silver-gelatin even though that profile is a pigment-paper stock. Clarify silver-gelatin chemistry vs generic paper response |

## 6. Cross-cutting findings

### A. The single picker hides process maturity

The picker currently combines typed material operators with legacy effects. The UI should distinguish at least:
- **Material processes** — typed input/output and inspectable intermediate fields.
- **Image effects** — legacy Canvas operations, useful for stylization and finishing.
- **Overlays / utilities** — OSD and similar non-material helpers.

This is a presentation and semantics change; do not silently remove old saved-look IDs.

### B. Material profiles are not process definitions

The current print-system profiles provide parameter variations to one universal transfer function. Profiles should describe materials and machine settings, while process implementations describe distinct transfer mechanisms. A profile must not make an offset press, stencil duplicator and risograph interchangeable merely by changing numbers.

### C. Process names should state what the implementation actually models

Recommended interim naming:
- `digital-to-paper` → **Direct Digital Paper Transfer (approximation)** until toner/ink deposition is implemented.
- `paper-surface` → **Paper Reflectance Texture** until geometry, gloss and relief exist.
- `scanner-capture` → **Basic Reflective Scan Capture** until optical and sampling stages exist.
- `xerox-generation` → **Xerographic Copy Generation (first-order model)**.
- `risograph-transfer` → **Multi-plate Halftone Transfer** until the true riso workflow is separated from generic CMYK.

### D. Preset descriptions are part of technical integrity

Avoid implying measured stock emulation, a true three-colour riso workflow, spot-colour stencil masters, or full integral instant-film chemistry until those processes exist and are tested.

## 7. Recommended canonical catalogue (target taxonomy)

This is the target grouping, not a new implementation registry yet.

1. **OPTICAL SYSTEMS**
   - Lens / image formation
   - Optical halation
   - Optical diffusion
   - Digital/display bloom (separate subfamily)
   - Light leak / flare (creative or measured optical model, explicitly labelled)

2. **PHOTOCHEMISTRY**
   - Film exposure and emulsion response
   - Film development
   - Negative-to-paper exposure
   - Integral instant-film process (new)
   - Film gate transport (temporal)
   - Film damage and contamination (separate from emulsion chemistry)

3. **SUBSTRATES & SURFACES**
   - Paper reflectance / coating
   - Surface microstructure
   - Gloss and specular response (new)
   - Fibre geometry / relief (new)
   - Contamination / wear (separate material deposition process, future)

4. **PRINTING & REPROGRAPHY**
   - Colour separation / GCR / ink limits
   - Spot-colour master generation (new)
   - Offset press transfer
   - Risograph master and ink transfer (new distinct workflow)
   - Stencil duplicator master and ink transfer (new distinct workflow)
   - Digital inkjet transfer (new, if supported)
   - Electrophotographic toner transfer (new, separate from direct paper transfer)
   - Xerographic copy generation / repeated generations

5. **CAPTURE SYSTEMS**
   - Camera sensor exposure/readout
   - Reflective scanner optics and sampling
   - Scanner colour calibration / shading
   - Resampling and output encoding

6. **ELECTRONIC & TEMPORAL MEDIA**
   - CCD/camcorder acquisition
   - Composite video encoding and decoding
   - Tape transport and time-base errors
   - Interlaced fields
   - CRT beam, phosphor and persistence
   - OSD / overlays (utility)

7. **CREATIVE FINISHING (nonphysical)**
   - Exposure / tone
   - Stylized film look
   - Stylized xerox
   - Procedural light leaks
   - Grime / distress generators

## 8. Proposed implementation sequence after C0

| Stage | Scope | Acceptance condition |
|---|---|---|
| C1 | Registry and UI domain separation; legacy aliases remain loadable | Picker clearly distinguishes material processes from image effects and utilities; saved looks still load |
| C2 | Consolidate optical halation and diffusion concepts | One canonical operator per concept; legacy look imports migrate deterministically |
| C3 | Spot-colour master abstraction | Plate count, names, ink colour and coverage are explicit; alpha is preserved |
| C4 | Separate offset, risograph and stencil process workflows | Each has its own process contract and reference tests; no universal CMYK shortcut for spot-colour systems |
| C5 | Dedicated integral instant-film process | Distinct intermediate layers/states and a recipe that no longer routes through generic silver-gelatin printing |
| C6 | Capture and digital transfer fidelity | Scanner optics/sampling and toner/ink deposition are explicit, testable stages |
| C7 | Surface and film fidelity | Measured/reference-driven substrate and sensitometric improvements |

## 9. Non-goals and compatibility constraints

- C0 does not modify `src/effects.js`, `src/material-processes.js`, presets, profiles or runtime UI.
- Do not delete legacy IDs until saved-look import/migration tests cover them.
- Do not merge physically distinct processes merely because they share a visual outcome.
- Do not claim laboratory calibration without measured references.
- Do not integrate any of this into HENKEI during foundation development. HENKEI integration remains the final-stage task after FILTERS is coherent and validated.

## 10. Source files audited

- `src/looks.js` — preset recipes and effect parameter catalog.
- `src/effects.js` — legacy Canvas implementations.
- `src/material-processes.js` — typed process definitions and transfer functions.
- `src/material-profiles.js` — film, paper, optical, print and copier profile data.
- `src/engine.js` — execution-domain switching and ordered chain semantics.
- `src/app.js` — process picker, profile bindings, preset and history integration.
- `tests/material-processes.test.mjs` and `tests/print-fidelity.test.mjs` — current numerical acceptance coverage.
- `README.md` and `docs/PHYSICAL_PROCESS_GRAPH.md` — declared capabilities and limitations.


## 11. C1 implementation record — registry and UI domain separation

C1 is implemented in `src/filter-registry.js` and the process picker in `src/app.js`.

### Registry contract

- The registry is derived from the existing `EFFECTS` catalogue; it does not duplicate parameter schemas or replace the compatibility map.
- Every current effect ID remains an entry with the same `compatibilityId`.
- Typed operators whose existing schema declares `domain: "material"` are classified as **MATERIAL PROCESS**.
- `osd` is classified as **OVERLAY / UTILITY**.
- All remaining Canvas/RGB entries are classified as **IMAGE EFFECT**.
- The legacy `halation` and `diffusion` IDs point to the typed canonical concepts in registry metadata, but remain distinct executable compatibility entries. C1 does not silently rewrite saved chains.

### Picker behaviour

The ADD PROCESS dialog now groups entries by execution domain, then by catalogue family. Each choice displays its family and stable effect ID. This makes the distinction between inspectable typed material stages and legacy image-space operations visible before insertion.

### Acceptance coverage

`tests/catalogue-registry.test.mjs` checks:
1. Registry completeness against every `EFFECTS` key.
2. Stable compatibility IDs and complete parameter schemas.
3. Correct material, image-effect and utility classification.
4. Canonical optical concept mapping while preserving legacy IDs.
5. Resolution of every stage in every built-in look.

### Scope

No operator implementation, preset recipe, profile, saved-look format or execution order was changed. C2 remains responsible for consolidating the optical concepts and adding deterministic migration coverage. HENKEI remains outside the foundation implementation scope.


## 12. C2–C7 implementation record

The remaining catalogue milestones have been implemented as a foundation pass. Broad debugging, reference-chart acceptance expansion and fidelity tuning are intentionally deferred to a consolidated acceptance stage after the implementation set.

### C2 — Optical concept consolidation
- The picker no longer presents the legacy `halation` and `diffusion` entries as separate choices.
- Legacy nodes are deterministically normalized to `optical-halation` and `crisp-diffusion` at saved-look load, ELI_LOOK import and render/replay boundaries.
- Legacy IDs and their original parameter schemas remain registered for compatibility.

### C3 — Spot-colour master abstraction
- Added `spot-colour-separation`, with named masters, editable ink colours, independent strengths, stable master IDs and alpha preservation.
- Added a spot-master editor to the process inspector; up to eight masters can be authored.
- Master data is stored in the typed field metadata and carried into the transfer stage.

### C4 — Distinct print workflows
- Added `risograph-spot-transfer`, `offset-transfer` and `stencil-transfer` as separate process contracts.
- The workflows share low-level screening and deposition primitives but select different registration behaviour, screen mode and trapping defaults.
- Built-in risograph and stencil recipes now use named spot masters. Offset retains CMYK separation and uses the dedicated offset transfer.
- The former generic `risograph-transfer` remains available as the legacy multi-plate CMYK path.

### C5 — Integral instant-film process
- Added `integral-instant-exposure` and `integral-instant-reveal`.
- Exposure creates an explicit seven-channel intermediate layer stack: cyan, magenta and yellow dye images, developer, opacifier, white receiver and alpha.
- Reveal converts that layer stack to paper reflectance. The instant preset no longer routes through generic silver-gelatin printing.

### C6 — Capture and digital-transfer fidelity
- Added `electrophotographic-transfer` with explicit photoconductive exposure, charge retention, latent-image gain, developer activity, toner deposition and fuser spread.
- The Xerox preset now starts with electrophotographic transfer rather than the generic direct digital-to-paper approximation.
- Added `scanner-optics` for optical MTF filtering, sampling resolution, shading and read noise; material print recipes place it before scanner sensor capture.
- The original `digital-to-paper` operator remains available but is now explicitly named and described as a direct-transfer approximation.

### C7 — Surface and film fidelity
- Film grain now includes a shared correlated component across colour channels, rather than three fully independent noise fields.
- Paper profiles now expose surface-relief and fibre-direction coefficients alongside existing fibre, tooth and gloss descriptors.
- Paper surface transfer uses those profile dimensions to modulate directional fibre texture, micro-relief and a restrained gloss response. This remains a first-order still-image approximation, not a measured BRDF or geometric fibre simulation.

### Scope and deferred work
- No HENKEI files or runtime integration were changed.
- Legacy effect IDs and the generic CMYK transfer remain available for old recipes and imports.
- C1–C7 implementation is complete as a catalogue foundation pass; broad numerical acceptance and manual browser review are deliberately grouped into the next consolidated debugging phase.
