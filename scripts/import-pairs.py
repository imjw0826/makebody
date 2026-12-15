"""Split an approved ImageGen diptych per exercise and publish the two-pose assets."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "src/data/exercise-media.json"
REVIEW = ROOT / "design/review/contact.jpg"
SIZE = 720
MARGIN = 28
VERSION = "imagegen-atlas-v1"
REGISTERED = "imagegen-equipment-v2"

# Horizontal corrections in output pixels for these specific illustrations.
# Align the contact points (feet, pelvis, seat) when neither edge stays fixed.
OFFSETS = {
    "forward-lunge": (-54, 0),
    "dumbbell-lunge": (-64, 0),
    "dumbbell-lateral-lunge": (-60, 0),
    "reverse-lunge": (-40, 0),
    "reverse-pec-deck-fly": (-30, 0),
    "kettlebell-russian-twist": (-30, 98),
    "good-morning": (16, -16),
    "kettlebell-swing": (-46, 0),
    "dead-bug": (30, 0),
}


def split(source):
    # Work only in the whitespace between figures. Refuse to cut through a pose.
    rgb = Image.open(source).convert("RGB")
    pixels = np.asarray(rgb)
    occupied = pixels.min(axis=2) < 205
    mid = rgb.width // 2
    gaps = np.where(~occupied.any(axis=0))[0]
    candidates = gaps[abs(gaps - mid) < mid * 0.24]
    if not len(candidates):
        raise ValueError(f"No central gutter in {source}")
    seam = int(candidates[np.argmin(abs(candidates - mid))])
    bounds = []
    for start, stop in ((0, seam), (seam, rgb.width)):
        y, x = np.where(occupied[:, start:stop])
        bounds.append((start + x.min(), y.min(), start + x.max() + 1, y.max() + 1))
    # Keep a shared scale and baseline so a squat does not stretch to standing height.
    tallest = max(b - t for l, t, r, b in bounds)
    widest = max(r - l for l, t, r, b in bounds)
    scale = (SIZE - 2 * MARGIN) / max(tallest, widest)
    frames = []
    for (l, t, r, b), (start, stop) in zip(bounds, ((0, seam), (seam, rgb.width))):
        left, top = max(start, l - 8), max(0, t - 8)
        crop = rgb.crop((left, top, min(r + 8, stop), min(b + 8, rgb.height)))
        resized = crop.resize(
            (round(crop.width * scale), round(crop.height * scale)),
            Image.Resampling.LANCZOS,
        )
        x = round(SIZE / 2 - ((l + r) / 2 - left) * scale)
        # Anchor the bench, cable column or planted side when one arm or
        # both legs reach outward. Suspended chin-ups share a bar, not a floor.
        if source.stem in {
            "lying-leg-raise",
            "dumbbell-pullover",
            "reverse-crunch",
            "bicycle-crunch",
            "cable-lateral-raise",
            "dumbbell-front-raise",
            "back-extension",
            "machine-chest-press",
            "dumbbell-step-up",
            "kettlebell-swing",
            "dumbbell-lateral-lunge",
            "reverse-lunge",
            "forward-lunge",
            "dumbbell-lunge",
            "single-leg-dumbbell-rdl",
            "lat-pulldown",
            "lying-barbell-triceps-extension",
            "incline-reverse-fly",
            "hanging-leg-raise",
        }:
            x = round(SIZE / 2 - (widest / 2 + l - left) * scale)
        if source.stem in {
            "straight-arm-pulldown",
            "face-pull",
            "cable-glute-kickback",
            "leg-extension",
            "seated-leg-curl",
            "sit-up",
            "machine-high-row",
        }:
            x = round(SIZE / 2 + (widest / 2 - r + left) * scale)
        x += OFFSETS.get(source.stem, (0, 0))[len(frames)]
        if x < 0 or x + resized.width > SIZE:
            raise ValueError(f"Horizontal crop in {source}")
        y = round(SIZE / 2 + (tallest / 2 - b + top) * scale)
        if source.stem == "chin-up":
            y = round(SIZE / 2 + (top - rgb.height / 2) * scale)
        frame = Image.new("RGB", (SIZE, SIZE), "white")
        frame.paste(resized, (x, y))
        frames.append(frame)
    return frames


def publish(entry, frames, registered=False):
    gif = ROOT / "public" / entry["gif"]
    atlas = Image.new("RGB", (2 * SIZE, SIZE), "white")
    for n, frame in enumerate(frames):
        atlas.paste(frame, (SIZE * n, 0))
    atlas.save(ROOT / "public" / entry["atlas"], lossless=True)
    frames[0].save(ROOT / "public" / entry["poster"], lossless=True)
    # Median cut can wash out a small red target among many shades of gray.
    if registered:
        # A single palette prevents stationary steel and pads from flickering.
        indexed = tiles(atlas.quantize(method=Image.Quantize.MAXCOVERAGE))
    else:
        indexed = [f.quantize(method=Image.Quantize.MAXCOVERAGE) for f in frames]
    indexed[0].save(
        gif,
        save_all=True,
        append_images=indexed[1:],
        duration=[900, 900],
        loop=0,
        disposal=2,
        optimize=False,
    )
    entry["artwork"] = REGISTERED if registered else VERSION
    entry["mediaRevision"] = hashlib.sha256(gif.read_bytes()).hexdigest()[:16]


def tiles(atlas):
    if atlas.size != (2 * SIZE, SIZE):
        raise ValueError(f"Expected a registered atlas, got {atlas.size}")
    return [atlas.crop((x, 0, x + SIZE, SIZE)) for x in (0, SIZE)]


def review(entries, output):
    cols = 4
    width, height = 516, 294
    rows = (len(entries) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * width, rows * height), "#e4e4e7")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=17)
    for i, (key, entry) in enumerate(entries.items()):
        x, y = i % cols * width, i // cols * height
        draw.rectangle((x, y, x + width - 3, y + height - 3), fill="white")
        draw.text((x + 14, y + 9), f"{i + 1:03}   {key}", font=font, fill="#27272a")
        pair = Image.open(ROOT / "public" / entry["atlas"]).convert("RGB")
        sheet.paste(ImageOps.contain(pair, (512, 256)), (x, y + 34))
    sheet.save(output, quality=92, subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument(
        "--sources", type=Path, help="Directory of approved <id>.png pairs"
    )
    inputs.add_argument(
        "--registered",
        type=Path,
        help="Already registered atlas directory from equipment/render.mjs",
    )
    parser.add_argument("--sheet", type=Path, default=REVIEW)
    parser.add_argument("ids", nargs="*", help="Only import these exercises")
    args = parser.parse_args()
    entries = json.loads(MANIFEST.read_text())
    if args.registered:
        report = json.loads((args.registered / "report.json").read_text())
        for row in report:
            key = row["name"]
            if args.ids and key not in args.ids:
                continue
            atlas = Image.open(args.registered / f"{row['number']}.png").convert("RGB")
            publish(entries[key], tiles(atlas), registered=True)
    elif args.sources:
        keys = args.ids or list(entries)
        for key in keys:
            publish(entries[key], split(args.sources / f"{key}.png"))
    if args.sources or args.registered:
        MANIFEST.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n")
    review(entries, args.sheet)


if __name__ == "__main__":
    main()
