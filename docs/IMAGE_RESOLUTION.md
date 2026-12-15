# FORM exercise artwork

The [contact sheet](../design/review/contact.jpg) shows the two poses of each exercise in catalogue order. All 119 illustrations use the built-in Codex ImageGen tool. The web app ships static files and needs no generation service or credentials.

## Registered equipment pairs

The 98 exercises with equipment or a support (including the wall sit) use shared layers. The remaining 21 retain the prior artwork. [Full-frame differences](../design/review/difference.jpg) show the absolute difference in each RGB channel. Black means unchanged. The [per-pair checks](../design/review/checks.csv) list changed pixels, sampled areas and plate travel in 720 px output coordinates.

The compositor reads the two approved, [photo-referenced](PHOTO_REFERENCES.md) illustrations from the immutable Git revision in `scripts/equipment/render.mjs`. It uses masks to expose the athlete, restores exposed parts of the frame from a common view and places grips, cranks, sleds, weights and cable stacks in one coordinate system. The second pose uses the same equipment geometry. Horizontal fly arms turn in depth. The perspective drawing shows their projected length. Cable payout is measured at the swivel from the pulley tangent and divided by the illustrated pulley ratio. On assisted movements the counterweight travels opposite the kneeling pad.

Each entry in [equipment.json](../design/review/equipment.json) records the review regions at two output pixels per unit. The automated checks sample exposed fixed parts, axle centers and translated weight regions. They also compare the two lever radii, measure visible stack displacement and check the decoded atlas digest. The samples exclude occlusion boundaries. Review the full difference sheet alongside the contact sheet for these boundaries and projected or rotating parts.

Use Node 24, npm dependencies and a Python environment with Pillow 13 and NumPy. Rendering requires the original Git revision (a full clone). Verification runs in a shallow checkout. The importer skips independent resizing and uses a shared GIF palette for the two registered frames.

```sh
npm ci
node scripts/equipment/render.mjs /tmp/form-equipment
node scripts/equipment/check.mjs /tmp/form-equipment
# Inspect the difference sheet and individual numbered PNGs before publishing.
python scripts/import-pairs.py --registered /tmp/form-equipment
cp /tmp/form-equipment/report.json design/review/equipment.json
cp /tmp/form-equipment/difference.jpg /tmp/form-equipment/checks.csv design/review/
npm run check:equipment
```

## Original source and review

1. Review the Korean instructions and [reference photos](PHOTO_REFERENCES.md) for the pose, grip and equipment. The reference photos stay outside this repository.
2. Generate one original wide image containing both poses with a shared viewpoint. The [prompts](../design/atlas-prompts.json) record the shared instructions and exercise-specific direction. The model has a blank egg-shaped head, black shorts, clean grayscale anatomical contours and red working muscle groups.
3. Compare both poses against the exercise and equipment. Check the head, limb count, joint angles, support points, pulley path, attachments, weights and camera. Regenerate failed pairs. Keep the approved PNGs externally named `<exercise-id>.png`.
4. Import the approved pairs and inspect the contact sheet. The checked-in 1440 × 720 lossless WebP atlas retains both final 720 × 720 frames, so reviewing them needs no original files.

## Original diptych import

Use this path for unregistered original artwork only. It finds a clean vertical gutter near the center, applies one scale to both poses and places the resulting frames on white. For replacements, review the horizontal alignment settings in `scripts/import-pairs.py` against the new artwork. The first pose becomes the poster. The player uses the two atlas tiles and the download uses an infinite GIF with 900 ms per pose. Maximum coverage quantization preserves small red muscle highlights in the GIF palette. The manifest includes a revision derived from the GIF digest.

```sh
python3 -m venv /tmp/form-media
. /tmp/form-media/bin/activate
python -m pip install numpy Pillow
# Import one replacement. Omit the ID to import a complete set.
python scripts/import-pairs.py --sources /path/to/approved-pairs push-up
# Regenerate the review sheet alone from the published WebPs.
python scripts/import-pairs.py
```

## Verify

```sh
npm ci
npm run check:media
python scripts/verify-animation.py
python scripts/verify-resolution.py
node --experimental-strip-types src/features/insights/stats.selfcheck.ts
npx tsc --noEmit
npm run build
```

The checks decode the files, compare the first tile to the poster and both tiles to the downloaded GIF after palette conversion, and verify frame changes, visible targets, dimensions, looping, timing and cache revisions. Earlier sprite sheets, `scripts/figure/`, restoration, upscaling and interpolation tools are historical. Invoking their exporters can overwrite the current artwork.
