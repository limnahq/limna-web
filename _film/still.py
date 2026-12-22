"""One still from a part of the film, with its words:
    python _film/still.py torkan [layer ...]      -> _film/out/torkan.png   (name layers to paint only those again; 'all' for every one)"""
import os, sys, time
from concurrent.futures import ProcessPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); CACHE, OUT = os.path.join(HERE, "cache"), os.path.join(HERE, "out")
def file(part, k): return os.path.join(CACHE, f"{part}-{k}.npy")
def paint(a):
    import numpy as np
    from parts import PARTS
    part, k = a; t = time.time(); S = next(l for l in PARTS[part].layers if l[0] == k)[1](); np.save(file(part, k), (S.c if hasattr(S, "c") else S).astype(np.float16)); return "%s %.1f s" % (k, time.time() - t)
def words(txt, x, y, em, cols, seed=23, lead=1.02):
    """The words, laid in with the same brush: a soft pool of shade behind light ones, a breath of light behind dark ones."""
    from shots import np, cv2, sheet, hexc, mix, PAD; from letters import lines
    if x == "mid": b = lines(txt, 0, y, em, lead, ss=2)[1]; x = 960 - (b[:, 0].min() + b[:, 2].max()) / 2
    m, box = lines(txt, x + PAD, y + PAD, em, lead); S = sheet(seed); a, b = hexc(cols[0]), hexc(cols[1]); light = a.mean() > .5; r = max(2., em * .05)
    if light: S.fill(cv2.GaussianBlur(np.roll(m, (int(r), int(r * .7)), (0, 1)), (0, 0), r) * .55, hexc("#0C2323")); S.fill(cv2.GaussianBlur(m, (0, 0), em * .25) * .42, hexc("#0F2C2B"))
    else: S.fill(cv2.GaussianBlur(m, (0, 0), em * .22) * .45, hexc("#FFE9B4"))
    q = np.clip((np.arange(S.w) - PAD - x) / 900, 0, 1).astype(np.float32); col = mix(np.broadcast_to(a, (S.w, 3)), b, q); S.fill(m, col[None]); S.cover(m, lambda u, v: col[np.clip(u, 0, S.w - 1).astype(int)], max(6., em * .11), -.5, .85, 1.6, 4., .2, tv=.035, jit=.010 if light else .05, hue=.006); return S.c
def compose(part, v_=0):
    import numpy as np
    from parts import PARTS, W, H, PAD, hexc
    from plane import bokeh, place, over, glow, grade; from brush import save
    P = PARTS[part]; v = P.view; A = None; dark = False; y, x = np.mgrid[0:H, 0:W].astype(np.float32); sx, sy, sk = P.sun; low = (sk * np.exp(-(np.hypot((x - sx) / 1.7, y - sy) / 230) ** 1.4))[..., None]
    for l in P.layers:
        if l[0] in P.skip[v_]: continue
        if l[0] == "text":
            A = 1 - (1 - A) * (1 - low * np.array([.42, .30, .12], np.float32))
            dark = bool(P.words) and hexc(P.words[v_][0][4][0]).mean() < .5
            if dark: A = glow(A.astype(np.float32), *P.glow)      # dark ink stays dark: the bloom belongs to the sky behind it
            for w in (P.words or [[]])[v_]: A = over(A, place(words(*w), 1e4, (0, 0, 0), v.hor, v.F))
            continue
        k, _, z, q = l; L = place(np.load(file(part, k)).astype(np.float32), z, (0, 0, 0), v.hor, v.F)
        if A is None: A = bokeh(np.dstack([L[..., :3], np.ones((H, W), np.float32)]), v.blur(z) * q)[..., :3]
        else: A = over(A, bokeh(L, v.blur(z) * q))
    if not dark: A = glow(A.astype(np.float32), *P.glow); A = 1 - (1 - A) * (1 - low * np.array([.16, .11, .03], np.float32))
    A = grade(A)
    if P.logo:                                                       # the mark is never painted over: exact shape, exact colour
        import cv2; cx, cy, w = P.logo; m = cv2.imread(os.path.join(HERE, "assets", "logo.png"), cv2.IMREAD_UNCHANGED); m = m[..., -1] if m.ndim == 3 else m; h = int(round(w * m.shape[0] / m.shape[1])); m = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255; q = A[cy - h // 2:cy - h // 2 + h, cx - w // 2:cx - w // 2 + w]; q[:] = q * (1 - m) + m * hexc("#1D4743")
    os.makedirs(OUT, exist_ok=True); save(os.path.join(OUT, part + ("-%d" % (v_ + 1) if v_ else "") + ".png"), A)
if __name__ == "__main__":
    from parts import PARTS
    t = time.time(); os.makedirs(CACHE, exist_ok=True); part, sel = sys.argv[1], sys.argv[2:]; todo = [(part, l[0]) for l in PARTS[part].layers if l[0] != "text" and (l[0] in sel or "all" in sel or not os.path.exists(file(part, l[0])))]
    with ProcessPoolExecutor(4) as ex: print(", ".join(ex.map(paint, todo)))
    n = len(PARTS[part].words or [0])
    with ProcessPoolExecutor(3) as ex: list(ex.map(compose, [part] * n, range(n)))
    print("out/%s.png, %.0f s" % (part, time.time() - t))
