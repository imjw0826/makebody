"""Render the entire current exercise catalogue, or specific IDs for review."""

import argparse
from hashlib import sha256
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import json
import subprocess
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from poses import scene

manifest = Path("src/data/exercise-media.json")
art = Path("public/anatomy")


def flatten(frame):
    out = Image.new("RGB", frame.size, "white")
    out.paste(frame, mask=frame.getchannel("A"))
    return out


def render(ex):
    key = ex["id"]
    poses = [scene(ex, t) for t in range(2)]
    assert np.allclose(poses[0].camera(), poses[1].camera()), key
    bounds = np.array([a.bounds() for a in poses])
    box = np.array([bounds[:, 0].min(0), bounds[:, 1].max(0)])
    frames = [a.render(box.mean(0), np.ptp(box, axis=0).max() * 1.10) for a in poses]
    atlas = Image.new("RGBA", (1440, 720))
    for i, frame in enumerate(frames):
        atlas.paste(frame, (i * 720, 0))
    gif = art / f"{key}.gif"
    sheet = art / f"{key}-atlas.webp"
    poster = art / f"{key}-poster.webp"
    frames[0].save(poster, lossless=True, method=2)
    atlas.save(sheet, lossless=True, method=2)
    flat = list(map(flatten, frames))
    flat[0].save(
        gif,
        save_all=True,
        append_images=flat[1:],
        duration=[900, 900],
        loop=0,
        disposal=2,
    )
    with Image.open(gif) as img:
        assert img.n_frames == 2, key
    return key, dict(
        gif=str(gif.relative_to("public")),
        atlas=str(sheet.relative_to("public")),
        poster=str(poster.relative_to("public")),
        width=720,
        height=720,
        columns=2,
        frameCount=2,
        durations=[900, 900],
        kind="illustrated-gif",
        artwork="form-studio-v1",
        mediaRevision=sha256(gif.read_bytes()).hexdigest()[:16],
        playbackMode="two-pose",
    )


def contact(ids, path):
    cell = 172
    w = cell * 2 + 18
    h = cell + 34
    cols = 5
    sheet = Image.new("RGB", (cols * w, ((len(ids) + cols - 1) // cols) * h), "white")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=15)
    for i, key in enumerate(ids):
        x, y = i % cols * w, i // cols * h
        im = Image.open(art / f"{key}-atlas.webp").convert("RGBA")
        tile = flatten(im.resize((cell * 2, cell), Image.Resampling.LANCZOS))
        sheet.paste(tile, (x + 9, y + 3))
        draw.text((x + 12, y + cell + 5), key, font=font, fill="#22252a")
        draw.rectangle((x, y, x + w - 1, y + h - 1), outline="#e4e4e5")
    sheet.save(path, quality=94)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--sheet", default="design/review/contact.jpg")
    parser.add_argument("--sheet-only", action="store_true")
    args = parser.parse_args()
    exercises = json.loads(
        subprocess.check_output(
            [
                "node",
                "--experimental-strip-types",
                "--input-type=module",
                "-e",
                """import {exercises} from './src/data/exercises.ts';
        import {extraExercises} from './src/data/exercises.extra.ts';
        console.log(JSON.stringify([...exercises,...extraExercises]))""",
            ]
        )
    )
    catalogue = {ex["id"]: ex for ex in exercises}
    assert len(catalogue) == len(exercises)
    ids = args.ids or list(catalogue)
    if not args.sheet_only:
        with ProcessPoolExecutor(max_workers=5) as pool:
            results = dict(pool.map(render, [catalogue[key] for key in ids]))
        media = json.loads(manifest.read_text()) if args.ids else {}
        media.update(results)
        manifest.write_text(json.dumps(media, indent=2) + "\n")
    contact(ids, args.sheet)
    print(len(ids), "exercises:", args.sheet)
