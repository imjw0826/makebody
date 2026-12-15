#!/usr/bin/env python3
"""Make overlays and rebuild comparison.html. Run: python3 tools/build.py (needs pillow). Reads tools/pairs.json."""
import base64, io, json, os, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); trial = os.path.dirname(here)
live = os.path.join(trial, '..', '..', 'public', 'anatomy')
pairs = json.load(open(os.path.join(here, 'pairs.json')))

def overlay(a, b, out):
    A = Image.open(a).convert('L').resize((512, 512)); B = Image.open(b).convert('L').resize((512, 512))
    pa, pb = A.load(), B.load(); o = Image.new('RGB', (512, 512), 'white'); po = o.load()
    for y in range(512):
        for x in range(512):
            da, db = pa[x, y] < 170, pb[x, y] < 170
            po[x, y] = (0, 0, 0) if da and db else (230, 40, 40) if da else (40, 70, 230) if db else (255, 255, 255)
    o.save(out)

def uri(img, size=480):
    img = img.convert('RGB').resize((size, size)); buf = io.BytesIO(); img.save(buf, 'WEBP', quality=82)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()

def png(name): return os.path.join(trial, name)
ph = '<div class="ph">not generated</div>'
rows = []
for p in pairs:
    s, ls = p['slug'], p['live']
    atlas = Image.open(os.path.join(live, ls + '-atlas.webp')).convert('RGB'); w, h = atlas.size
    cur = [atlas.crop((0, 0, w // 2, h)), atlas.crop((w // 2, 0, w, h))]
    curh = '<div class="pair">' + ''.join(f'<img src="{uri(c)}">' for c in cur) + '</div>'
    f1, f2 = png(s + '_1.png'), png(s + '_2.png')
    if os.path.exists(f1) and os.path.exists(f2):
        ov = png(s + '_overlay.png'); overlay(f1, f2, ov)
        u1, u2 = uri(Image.open(f1)), uri(Image.open(f2))
        nb = f'<div class="pair"><img src="{u1}"><img src="{u2}"></div>'
        an = f'<div class="anim"><img src="{u1}"><img src="{u2}"></div>'
        ovh = f'<img src="{uri(Image.open(ov))}">'
    elif os.path.exists(f1):
        nb = f'<div class="pair"><img src="{uri(Image.open(f1))}">{ph}</div>'; an = ovh = ph
    else: nb = an = ovh = ph
    rows.append(f'<tr><td><b>{p["name"]}</b></td><td>{curh}</td><td>{nb}</td><td>{an}</td><td>{ovh}</td><td class="n">{p["notes"]}</td></tr>')
done = sum(1 for p in pairs if os.path.exists(png(p['slug'] + '_2.png')))
head = open(os.path.join(here, 'head.html')).read().replace('{{DONE}}', str(done))
open(os.path.join(trial, 'comparison.html'), 'w').write(head + ''.join(rows) + '</table>')
print('rebuilt', len(rows), 'rows;', done, 'pairs')
