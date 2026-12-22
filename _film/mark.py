"""The mark, painted by hand. The shape comes from assets/logo.png; here it is drawn with a brush, one ring and one letter after the other, a little
crooked and with dry bristles. u = 0 is the painted mark, u = 1 the real one, exactly; between them the edge travels from the one to the other.
    python _film/mark.py      -> cache/mark.npz and out/mark.png to look at"""
import os, sys, math
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); FILE = os.path.join(HERE, "cache", "mark.npz")
from live import _flow, hexc, sm, fbm, clamp
MW, INKM = 2400, hexc("#1D4743"); MARG = 90                            # how wide the mark is worked out; its colour; room round it for the brush
def exact(w):
    m = cv2.imread(os.path.join(HERE, "assets", "logo.png"), cv2.IMREAD_UNCHANGED); m = m[..., -1] if m.ndim == 3 else m; h = int(round(w * m.shape[0] / m.shape[1])); return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def field(a):
    """Distance to the edge, + inside; sharp to a part of a point."""
    f = 2; b = cv2.resize(a, None, fx=f, fy=f, interpolation=cv2.INTER_CUBIC) > .5; b = b.astype(np.uint8); d = cv2.distanceTransform(b, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - b, cv2.DIST_L2, 5); return cv2.resize(d, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA) / f
def noise(shape, size, seed, k=2):
    n = fbm(shape, size, seed, k); return (n - n.mean()) / (n.std() + 1e-6)
def build():
    a = np.pad(exact(MW), MARG); h, w = a.shape; D = field(a); c, lab, st, ce = cv2.connectedComponentsWithStats((a > .5).astype(np.uint8), connectivity=8); parts = [q for q in range(1, c) if st[q, 4] > 60]; ih = h - 2 * MARG; ic = np.array([MARG + ih / 2, MARG + ih / 2])
    rings = sorted([q for q in parts if st[q, 0] < MARG + ih and st[q, 0] + st[q, 2] <= MARG + ih + 6], key=lambda q: st[q, 2]); letters = sorted([q for q in parts if q not in rings], key=lambda q: st[q, 0]); print("rings", [st[q].tolist() for q in rings], "letters", [st[q].tolist() for q in letters])
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); T = np.full((h, w), 9., np.float32); own = np.zeros((h, w), np.int32); best = np.full((h, w), 1e9, np.float32)
    for q in parts: d = cv2.distanceTransform((lab != q).astype(np.uint8), cv2.DIST_L2, 5); m = d < best; best[m] = d[m]; own[m] = q
    grain = np.zeros((h, w), np.float32); r = np.random.default_rng(5); wob = np.zeros((2, h, w), np.float32); fat = np.zeros((h, w), np.float32); now = 0.
    rn = np.random.default_rng(12).standard_normal((900, 4096)).astype(np.float32)                          # bristles: long streaks, sampled along every stroke
    rn = cv2.GaussianBlur(rn, (0, 0), sigmaX=90, sigmaY=1.1); rn = (rn - rn.mean()) / rn.std()
    th = np.arctan2(yy - ic[1], xx - ic[0]); rad = np.hypot(xx - ic[0], yy - ic[1])
    for j, q in enumerate(rings):
        o = own == q; R = float(st[q, 2]) / 2; dot = R < ih * .09; s0 = r.uniform(-2.2, -1.2); p = ((th - s0) / (2 * math.pi)) % 1; dur = .22 if dot else .55 + .95 * R / (ih / 2)
        T[o] = now + dur * p[o] if not dot else now + dur * np.clip(rad / max(R, 1), 0, 1)[o]; now += dur * .80; g = cv2.remap(rn, (p * 3300 + 40 * j).astype(np.float32), np.clip((rad - R) * 2.2 + 300 + 97 * j, 0, 899).astype(np.float32), cv2.INTER_LINEAR); grain[o] = g[o]
        k = np.arange(1, 5)[:, None, None]; ph = r.uniform(0, 6.28, (4, 1, 1)); am = r.normal(0, 1, (4, 1, 1)) / k; v = (am * np.sin(k * th[None] + ph)).sum(0); v2 = (r.normal(0, 1, (4, 1, 1)) / k ** .5 * np.sin((k + 1) * th[None] + ph[::-1])).sum(0); off = v * ih * (.004 if dot else .0085); wob[0][o] = (off * np.cos(th))[o]; wob[1][o] = (off * np.sin(th))[o]
        press = (1.05 - 1.15 * p ** 3.0) if not dot else np.zeros_like(p); fat[o] = (ih * .0052 * (press + .55 * v2))[o]                                                 # the brush is full when the ring is begun and runs dry before it closes
    Db = cv2.GaussianBlur(D, (0, 0), 3); De = D + noise((h, w), 120, 21) * 5 + noise((h, w), 34, 22) * 1.6; few = sm(noise((h, w), 190, 23), -.2, 1.1) * .55 + .30
    for j, q in enumerate(letters):
        o = own == q; x0, y0, bw, bh = st[q, :4]; f = 4; g0 = cv2.resize((lab == q).astype(np.float32)[y0:y0 + bh, x0:x0 + bw], None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA) > .5; ys, xs = np.where(g0); s = np.argmin(xs + .45 * ys); F_ = _flow(g0.astype(np.uint8), ys[s], xs[s]); L = F_[g0].max(); F_ = np.where(F_ < 1e8, F_, 0).astype(np.float32); _, lb = cv2.distanceTransformWithLabels((~g0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); v = np.zeros(lb.max() + 1, np.float32); v[lb[g0]] = F_[g0]; F_ = np.pad(v[lb], 40, mode="edge")
        full = cv2.resize(F_, None, fx=f, fy=f, interpolation=cv2.INTER_LINEAR); X, Y = x0 - 160, y0 - 160; ya, xa = max(Y, 0), max(X, 0); q_ = full[ya - Y:ya - Y + min(h - ya, full.shape[0] - (ya - Y)), xa - X:xa - X + min(w - xa, full.shape[1] - (xa - X))]; M_ = np.zeros((h, w), np.float32); M_[ya:ya + q_.shape[0], xa:xa + q_.shape[1]] = q_; dur = .34 + .30 * min(L * f / (ih * 1.6), 2.2); T[o] = now + dur * (M_ / max(L, 1))[o]; now += dur * .82
        an = r.normal(0, .010); cx, cy = x0 + bw / 2, y0 + bh / 2; dx, dy = r.normal(0, ih * .004), r.normal(0, ih * .011); wob[0][o] = (-(yy - cy) * an + dx)[o]; wob[1][o] = ((xx - cx) * an + dy)[o]; fat[o] = ih * .004 * (r.normal(0, .5) + (1 - 1.6 * (M_ / max(L, 1)))[o]); 
        side = (cv2.Sobel(Db, cv2.CV_32F, 1, 0, ksize=5) * .83 + cv2.Sobel(Db, cv2.CV_32F, 0, 1, ksize=5) * .55) > 0; grain[o] = cv2.remap(rn, np.clip(M_ * f * 1.5 + 330 * j, 0, 4095).astype(np.float32), np.clip(np.where(side, 200 - (22 - De) * .8, 200 + (22 - De) * .8) + 90 * j, 0, 899).astype(np.float32), cv2.INTER_LINEAR)[o] * few[o]     # the bristles run along the stroke
    calm = np.where(rad < ih * .09, .15, 1.).astype(np.float32); soft = cv2.GaussianBlur(D, (0, 0), ih * .016)
    # the hand: a slow tremble on top, a rougher edge where the bristles are dry
    wob[0] += noise((h, w), 210, 1) * ih * .0050 + noise((h, w), 60, 2) * ih * .0016; wob[1] += noise((h, w), 210, 3) * ih * .0050 + noise((h, w), 60, 4) * ih * .0016; wob = np.stack([cv2.GaussianBlur(v, (0, 0), 3) * calm for v in wob])
    P = cv2.remap(D * .35 + soft * .65, xx - wob[0], yy - wob[1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) + cv2.GaussianBlur(fat, (0, 0), 2) + grain * ih * .0009 + noise((h, w), 14, 7, 3) * ih * .0009 + ih * .0025
    dry = np.clip(.5 + .5 * noise((h, w), 330, 9), 0, 1.4); hole = sm(grain * .62 + noise((h, w), 5, 10) * .34, 1.02 - .30 * dry, 1.45 - .30 * dry); edge = np.exp(-np.maximum(P, 0) / (ih * .010)); tone = np.clip(1 + .16 * grain / 2 + .10 * noise((h, w), 130, 11) - .20 * edge, .5, 1.6)          # dry streaks where the paper shows; the paint gathers darker along the edge
    T /= now; np.savez(FILE, D=D.astype(np.float16), P=P.astype(np.float16), T=T.astype(np.float16), hole=(hole * 255).astype(np.uint8), tone=tone.astype(np.float16), box=np.array([MARG, MARG, MW, ih]))
_M = {}
def load():
    if not _M:
        if not os.path.exists(FILE): build()
        Z = np.load(FILE); _M.update({n: Z[n].astype(np.float32) if n != "hole" else Z[n].astype(np.float32) / 255 for n in "D P T hole tone".split()}); _M["a"] = np.pad(exact(MW), MARG)
    return _M
def sheet(u=0., t=2., scale=1.):
    """The mark u of the way from painted to real, t of the way drawn; scale = output points per point of the mark. -> how much ink, 0..1, and its colour."""
    m = load()
    if u >= 1: return m["a"], np.broadcast_to(INKM, m["a"].shape + (3,)).astype(np.float32)
    s = max(.5 / max(scale, 1e-3), .5); d = m["P"] * (1 - u) + m["D"] * u; A = np.clip(d / (2 * s) + .5, 0, 1); A = A * (1 - .85 * m["hole"] * (1 - sm(u, 0., .75))); v = sm(u, .55, 1.); A = A * (1 - v) + m["a"] * v
    if t < 1.2: e = .035; A = A * np.clip((t * (1 + e) - m["T"]) / e, 0, 1)
    k = 1 - sm(u, .1, .9); tone = 1 + (m["tone"] - 1) * k; light = np.clip(tone - .92, 0, 1)[..., None]; C = INKM * tone[..., None] + (hexc("#4E8C84") - INKM) * light * .75 * k; return A.astype(np.float32), np.clip(C, 0, 1).astype(np.float32)
if __name__ == "__main__":
    build(); O = []
    for u, t in ((0, 2.), (0, .55), (.35, 2.), (.7, 2.), (1, 2.)): A, C = sheet(u, t); p = np.broadcast_to(hexc("#F4F1E9"), C.shape); I = p * (1 - A[..., None]) + C * A[..., None]; O.append(cv2.resize(I, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
    cv2.imwrite(os.path.join(HERE, "out", "mark.png"), (np.vstack(O)[..., ::-1] * 255).astype(np.uint8))
