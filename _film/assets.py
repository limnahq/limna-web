"""Prepares type and logo for the film. Plain Python, run once:
    pip install pillow fonttools brotli numpy
    python _film/assets.py
Writes _film/assets/: AlbertSans.ttf (from fonts/*.woff2), one mask per text, the logo mask.
"""
import json, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "assets")
os.makedirs(OUT, exist_ok=True)

f = TTFont(os.path.join(ROOT, "fonts/albert-latin.woff2"))
f.flavor = None
TTF = os.path.join(OUT, "AlbertSans.ttf")
f.save(TTF)

EM = 420          # pixels per em
PAD = 90          # clear paper round the type, room for the pressed bevel

TEXTS = {         # exactly as decided; \n is only a line break
    "a1": ("Torkan", 640),
    "a2": ("Bonden vet inte var\nvattnet behövs mest.", 560),
    "b1": ("Bojen", 640),
    "b2": ("Mäter dammen.\nSensorer mäter marken.", 560),
    "c1": ("Beslutet", 640),
    "c2": ("Rätt vatten, på rätt plats,\ni rätt tid.", 560),
    "url": ("limna.se", 560),
}
meta = {}
for key, (txt, wght) in TEXTS.items():
    font = ImageFont.truetype(TTF, EM)
    font.set_variation_by_axes([wght])
    lines = txt.split("\n")
    lead = int(EM * 1.22)
    track = EM * 0.006
    def width(s):
        return sum(font.getlength(c) for c in s) + track * (len(s) - 1)
    # kerning-aware pen positions
    w = int(max(font.getlength(l) + track * len(l) for l in lines)) + 2 * PAD
    h = lead * (len(lines) - 1) + int(EM * 1.25) + 2 * PAD
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        base = PAD + int(EM * 0.95) + i * lead
        for j, c in enumerate(l):
            x = PAD + font.getlength(l[:j + 1]) - font.getlength(c) + track * j
            d.text((x, base), c, font=font, fill=255, anchor="ls")
    im.save(os.path.join(OUT, f"text_{key}.png"))
    meta[key] = dict(w=w / EM, h=h / EM, pad=PAD / EM, text=txt.replace("\n", " "))

# Logo: the file's own outlines, transformed exactly as the SVG says, non-zero fill.
svg = open(os.path.join(ROOT, "img/limna-logga.svg"), encoding="utf8").read()
vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
W = 4000
k = W / vb[2]
SS = 2
H = int(round(vb[3] * k))
def matrix(s):
    M = np.eye(3)
    for name, args in re.findall(r"(\w+)\(([^)]*)\)", s):
        a = [float(v) for v in re.split(r"[ ,]+", args.strip())]
        T = np.eye(3)
        if name == "translate": T[0, 2], T[1, 2] = a[0], a[1] if len(a) > 1 else 0
        elif name == "scale": T[0, 0], T[1, 1] = a[0], a[1] if len(a) > 1 else a[0]
        M = M @ T
    return M
wind = np.zeros((H * SS, W * SS), np.int16)
stack = [np.eye(3)]
for m in re.finditer(r"<(/?)(g|path)\b([^>]*)>", svg):
    close, tag, attrs = m.groups()
    if tag == "g":
        if close: stack.pop()
        else:
            t = re.search(r'transform="([^"]+)"', attrs)
            stack.append(stack[-1] @ matrix(t.group(1)) if t else stack[-1])
        continue
    M = stack[-1]
    pen = RecordingPen()
    parse_path(re.search(r'\bd="([^"]+)"', attrs).group(1), pen)
    contours, cur = [], []
    for op, a in pen.value:
        if op == "moveTo":
            if len(cur) > 2: contours.append(cur)
            cur = [a[0]]
        elif op == "lineTo": cur.append(a[0])
        elif op == "curveTo":
            p0, (p1, p2, p3) = cur[-1], a
            for s in np.linspace(0, 1, 17)[1:]:
                cur.append(tuple((1-s)**3*np.array(p0)+3*(1-s)**2*s*np.array(p1)+3*(1-s)*s*s*np.array(p2)+s**3*np.array(p3)))
    if len(cur) > 2: contours.append(cur)
    for c in contours:
        p = np.c_[np.array(c, float), np.ones(len(c))] @ M.T
        p = p[:, :2] * k * SS
        area = 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
        im = Image.new("1", (W * SS, H * SS), 0)
        ImageDraw.Draw(im).polygon([tuple(q) for q in p], fill=1)
        wind += np.array(im, np.int16) * (1 if area > 0 else -1)
mask = Image.fromarray(((wind != 0) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
pad = 120
full = Image.new("L", (W + 2 * pad, H + 2 * pad), 0)
full.paste(mask, (pad, pad))
full.save(os.path.join(OUT, "logo.png"))
meta["logo"] = dict(w=(W + 2 * pad) / W, h=(H + 2 * pad) / W, pad=pad / W)
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=1, ensure_ascii=False)
print(json.dumps(meta, ensure_ascii=False, indent=1))
