# ELI LAB FILTERS — Material History / Provenance

## Purpose

Material History records the physical history of an image as a replayable artifact graph. It is not a flat undo stack and it does not store flattened output images as the authoritative project state.

## Data model

- **Source root:** immutable source identity, display name, exact dimensions and bounded sampled fingerprint.
- **Branch:** named path with a root artifact and current head artifact.
- **Artifact:** a committed material transfer, parent ID, branch ID, named output, renderer seed, output representation, compact diagnostics and an ordered recipe snapshot.
- **Recipe step:** process ID/type/version/domain, enabled state, seed and complete parameter object.

The v1 format is ELI_MATERIAL_HISTORY. Runtime Canvas objects, typed arrays, microscope pixel snapshots and rendered full-resolution generations are not serialized.

## Interaction

1. Load an original image or the generated sample scene.
2. Build or select a process chain and inspect it in the microscope.
3. Use **COMMIT AS ARTIFACT** to create a durable provenance node.
4. Commit later transfers to extend the active branch.
5. Use **A/B** on any artifact to replay it into the comparison baseline.
6. Use **BRANCH** on any artifact—including the original source—to create a named new branch and continue processing from that state.
7. Export/import the history JSON. Import requires the matching original source to be loaded.

Changing effect parameters does not implicitly create history. The user explicitly decides which outputs become named artifacts.

## Replay and memory policy

The graph stores recipes, not rendered pixels. To reconstruct an artifact, the application walks parent links to the source root, then evaluates each committed recipe in order with its recorded engine and process seeds. This allows arbitrary earlier generations to be revisited without retaining a full-resolution image for every node.

The working source remains immutable. Replay occurs in an isolated renderer, so A/B and branch reconstruction do not disturb the active process chain. Restoring a history document reconstructs its active node after the original source is reloaded.

## Persistence and identity

Browser local storage is keyed by a bounded sampled fingerprint and dimensions. The fingerprint is sampled from a 96×96 reduction and is intended to avoid accidental source mismatches; it is not a cryptographic checksum. Exported documents contain no image data. Users must retain and reload the original source image to replay history in another session.

## Validation rules

- exactly one source root matching the loaded source;
- unique node and branch IDs;
- parent references point to earlier nodes;
- all branches point to extant nodes and their heads descend from their roots;
- active node and active branch must exist;
- process descriptors must contain registered effect types and parameter objects;
- source fingerprint and dimensions must match on import;
- recipe hashes are checked on export;
- replay stops with an explicit error if a process is no longer registered or fails numerical validation.

## Tests

tests/material-history.test.mjs covers source roots, immutable recipe snapshots, deterministic seeds, branch isolation, non-head append rejection, source mismatch, duplicate IDs, broken parent validation, JSON round-trip and branch lineage. Browser acceptance must additionally confirm pixel-identical replay for the same source and committed recipe.


## Preview and source import

The comparison wipe maps pointer coordinates against the contained image viewport, not the preview frame. The viewport is recomputed for the actual source/output dimensions and current responsive frame size, so letterboxing does not skew the divider for portrait or panoramic images. The preview and source canvases share the actual imported image dimensions; output canvas backing dimensions are resized on every source change.

Image import uses browser-native decoding with EXIF orientation normalization where supported and an Image decoder fallback. The imported image is copied into an owned source canvas before the source history fingerprint is calculated. The original owned canvas remains the immutable replay root. A missing MIME type is not by itself treated as a rejection; decoder support is the final check. Large sources are not silently downsampled, though the current typed-field allocator still enforces its 24 MP per-field ceiling.
