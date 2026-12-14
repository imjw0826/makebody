# FORM exercise artwork

The active media set is generated from the two TypeScript exercise arrays. The full [review sheet](../design/review/contact.jpg) pairs both poses in catalogue order. The first pose also serves as the thumbnail. The player uses transparent WebP, and the GIF is composited onto white for downloading.

## Rebuild

Run from the repository root with Node 24, a C++17 compiler and Python 3.15. Rendering runs offline after the dependencies have been installed. There is no additional build step on Pages.

```sh
python3 -m venv /tmp/form-studio
. /tmp/form-studio/bin/activate
python -m pip install numpy==2.5.5 Pillow==13.0.0
export FORM_RASTER=/tmp/form-studio/raster.so
c++ -O3 -std=c++17 -shared -fPIC scripts/figure/raster.cpp -o "$FORM_RASTER"
python scripts/figure/render.py
npm run check:media
python scripts/verify-animation.py
python scripts/verify-resolution.py
node --experimental-strip-types src/features/insights/stats.selfcheck.ts
npm run build
```

During authoring, pass one or more IDs and a separate preview path, e.g. `python scripts/figure/render.py front-plank wall-sit --sheet /tmp/holds.jpg`. This rewrites only their assets and manifest entries. Run `python scripts/figure/render.py --sheet-only` to refresh the full review sheet afterwards.

## Model and playback

- `poses.py` supplies the endpoints and camera for each movement. Static holds include small breathing changes. Alternating movements use opposite sides or a representative repetition.
- `athlete.py` builds the body from joint positions and muscle regions, using the exercise's primary and secondary muscle lists. `studio.py` builds the equipment and meshes.
- `raster.cpp` draws each pose into a 1440px depth buffer before the final 720px downsample. A common bounding box keeps the camera fixed through each pair.
- `render.py` produces the two-frame GIF, lossless WebP atlas, poster and manifest. In the animation check, each decoded WebP tile is composited onto white and quantized with the same adaptive GIF palette before pixel comparison. Fully transparent pixels may have arbitrary hidden RGB values.
- The two 900ms holds and 720px output preserve the November 2026 playback convention. The earlier restoration, image sheets, upscaling scripts and smoothing notes are historical. Running the older media builders would overwrite the current artwork.

The drawings simplify anatomy, machine geometry and hand rotation. Follow the written form cues for details that cannot be seen from the chosen camera angle.
