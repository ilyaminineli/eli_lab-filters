# Physical print reference calibration

## Purpose

The synthetic print chart remains a deterministic software regression fixture. It is not evidence of real press behaviour. This workflow introduces a separate physical reference path: generate a controlled target, print it without scaling, scan it, register the scan, measure patches and edge response, then export a versioned calibration record.

## Current implementation boundary

- `src/print-calibration.js` provides a versioned CAL-01 chart definition, chart renderer, four-point projective registration, robust central patch sampling, fine-line averaging and slanted-edge 10–90% transition-width measurement.
- `tests/print-calibration.test.mjs` verifies homography, invalid geometry handling, measurement and provenance.
- The calibration report is advisory. It does not silently rewrite material profiles. The report marks `quality.physicalReference` true only when the operator explicitly confirms that the uploaded scan is from a physical print; otherwise it remains an unconfirmed reference image.
- The current report estimates paper-white channel gain, neutral bias, substrate-relative black optical density, mean patch RMSE and slanted-edge 10–90% transition width in scan pixels. It records stock/process/scanner metadata supplied by the operator.
- Registration currently uses four manually selected fiducial centres in TL, TR, BR, BL order. This is deliberate: automatic fiducial detection and confidence scoring are not yet claimed.
- The slanted-edge result is a first-order edge-spread diagnostic, not a complete ISO-style MTF measurement. Fine-line patch averaging is a resolution check, not a halftone frequency/angle estimator.

## Capture protocol

1. Export CAL-01 at its native 1600 × 1200 dimensions.
2. Print at 100% / actual size. Disable fit-to-page, borderless expansion, driver sharpening, automatic contrast and colour correction where possible.
3. Record printer/press, process, ink/toner, substrate, print mode, resolution, date and any known driver or RIP settings.
4. Allow the print to stabilise/dry according to the process. Capture a flat, evenly illuminated scan at 600 ppi or higher, 16-bit RGB/TIFF where possible. Disable scanner auto levels, sharpening, dust removal and colour restoration. Include the entire chart and all four fiducials.
5. Mark the four fiducial centres on the scan in clockwise order starting top-left. The projective transform rectifies perspective and scale.
6. Review patch measurements and RMSE. Repeat the capture if fiducials are clipped, patches are contaminated, the scan is unevenly illuminated or the chart has been resized non-uniformly.
7. Export the JSON calibration record alongside the untouched scan. Keep both as immutable reference evidence.

## Interpretation

Patch RGB values are scanner-space measurements, not absolute reflectance. A scanner ICC profile and a controlled neutral target are required before interpreting them as device-independent colourimetry. Paper-white gain and neutral bias are useful diagnostics, not a substitute for ICC characterisation. Black optical density is an approximate scanner-derived log density and must be compared only within a consistent capture chain.

The report is not yet an automatic profile fitter. Profile updates should be proposed only after multiple captures, repeatability checks and documented scanner/press conditions. Never average scans from different capture pipelines as if they were interchangeable.

## Next calibration increments

1. Interactive scan view with click-to-mark fiducials and perspective preview.
2. Slanted-edge analysis for edge spread / MTF and halftone region frequency/angle estimation.
3. Scanner flat-field correction and capture repeatability scoring.
4. Profile fitting with bounded parameter updates, residual plots and before/after validation against held-out scans.
5. Reference-set management: immutable scan, metadata, calibration JSON and profile revision linkage.
