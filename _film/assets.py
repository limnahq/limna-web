"""Turns img/limna-logga.svg into the mask the film uses (assets/logo.png), exactly as the file draws it.
    python _film/assets.py"""
import os, re
import numpy as np
from PIL import Image, ImageDraw
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import RecordingPen

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "assets")
os.makedirs(OUT, exist_ok=True)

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
