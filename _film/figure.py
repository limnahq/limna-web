"""Paints a 3D figure from its passes: flat planes of light and shade first, then bristle strokes that touch down on
fixed points of the surface (so they travel with it), then highlights, chipped edges and a pen line."""
import math
import numpy as np, cv2, OpenEXR
from brush import *

SUNCOL, ENVCOL = np.array([1, .86, .62]), np.array([.62, .70, .74])
def load(path):
    with OpenEXR.File(path) as e: ch = {k.split(".", 1)[1]: v.pixels for p in e.parts for k, v in p.channels.items()}
    g = lambda n: np.stack([ch[f"{n}.{c}"] for c in "XYZ"], -1); a = np.clip(ch["Combined"][..., 3], 0, 1); q = np.maximum(a, 1e-3)[..., None]; return dict(a=a, pos=g("Position") / 1, nrm=g("Normal"), idx=ch["Object Index.X"], alb=ch["Diffuse Color"] / q, light=(ch["Diffuse Direct"] + ch["Diffuse Indirect"]) / q)

class Tone:
    """Colours of light for one shot (display values that multiply the paint)."""
    def __init__(s, shade=(.40, .47, .52), half=(.80, .74, .66), light=(1.24, 1.10, .92), top="#FFF0BE", bounce=(.02, .05, .05), cuts=(.14, .48, .82), soft=.17): s.shade, s.half, s.light, s.top, s.bounce, s.cuts, s.soft = np.array(shade), np.array(half), np.array(light), hexc(top), np.array(bounce), cuts, soft
def paint_figure(exr, sun, cam, f, hor, size=(1920, 1080), tone=None, ink=2.6, water=None, seed=0, stroke=1., fog=None, decal=None):
    """Returns a premultiplied RGBA picture the size of the frame. decal = (part number, picture the size of the frame) lies on that part, in its light."""
    tone = tone or Tone(); D = load(exr); Z = np.load(exr.replace(".exr", ".npz")); H, W = D["a"].shape; ys, xs = np.where(D["a"] > .01); y0, y1, x0, x1 = max(ys.min() - 12, 0), min(ys.max() + 13, H), max(xs.min() - 12, 0), min(xs.max() + 13, W); D = {k: v[y0:y1, x0:x1] for k, v in D.items()}; h, w = D["a"].shape; rng = np.random.default_rng(seed); a = D["a"]; cam = np.asarray(cam, float)
    A = np.stack([SUNCOL, ENVCOL], 1); s, e = np.moveaxis(np.clip(np.einsum("ij,hwj->hwi", np.linalg.pinv(A), D["light"]), 0, None), -1, 0); s = cv2.medianBlur((s / 1.02).astype(np.float32), 3); e = cv2.GaussianBlur(e.astype(np.float32), (0, 0), 2.0); s = np.clip(s, 0, 1.2); idx = np.where(a > .5, np.round(D["idx"]), 0).astype(int); full = np.abs(D["idx"] - idx) < .02
    # spread every part a little past its edge so that nothing thin or grey creeps in from the background
    bad = (~full) | (a < .99); _, lab = cv2.distanceTransformWithLabels(bad.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ok = np.where(~bad); m = np.zeros(lab.max() + 1, int); m[lab[ok]] = np.arange(len(ok[0])); src = m[lab]; get = lambda v: v[ok][src]; alb, s, e, N, pos, id2 = get(D["alb"]), get(s), get(e), get(D["nrm"]), get(D["pos"]), get(idx); N = N / (np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9); view = unitv(cam - pos); L = unitv(np.asarray(sun, float))
    n1 = (fbm((h, w), 26, seed, 3) - .5) * .11; c0, c1, c2 = tone.cuts; sf = tone.soft; t1, t2, t3 = sm(s + n1, c0 - sf, c0 + sf), sm(s + n1, c1 - sf, c1 + sf), sm(s + n1 * .7, c2 - sf, c2 + sf); amb = np.clip(e / .95, .15, 1.15)[..., None]
    sh = alb * tone.shade * (.35 + .75 * amb) + tone.bounce * np.clip(.5 - N[..., 2:] * .8, 0, 1); hf = alb * tone.half * (.55 + .5 * amb); li = alb * tone.light * (.72 + .3 * amb) + (.100, .078, .040); tp = li * .72 + tone.top * .28 * np.clip(alb.max(-1, keepdims=True) * 1.4, .3, 1); U = mix(mix(mix(sh, hf, t1), li, t2), tp, t3 * .7)
    rimv = np.clip(1 - np.abs((N * view).sum(-1)), 0, 1); rimk = sm(rimv, .62, .86) * sm((N * L).sum(-1), -.05, .35) * sm(s, .02, .15); U = mix(U, np.clip(alb * 1.25 + tone.top * .30, 0, 1), rimk * .75); U = np.clip(U, 0, 1).astype(np.float32)
    S = Sheet(w, h, seed); S.fill(np.ones((h, w), np.float32), 0); S.c[..., :3] = U; Ub = cv2.GaussianBlur(U, (0, 0), 1.4); inkw = np.zeros((h, w), np.float32); group = np.zeros((h, w), np.float32)
    for i in sorted({int(k[1:]) for k in Z.files if k[0] == "P"}):
        pm = id2 == i; sz, ik, wear, gloss, grp = Z[f"m{i}"]; inkw[pm] = ik; group[pm] = grp
        if pm.sum() < 6: continue
        P, Nn, T, sd = Z[f"P{i}"], Z[f"N{i}"], Z[f"T{i}"], Z[f"s{i}"]; d = P - cam; zz = d[:, 1]; px = W / 2 + f * d[:, 0] / zz - x0; py = hor - f * d[:, 2] / zz - y0; ix, iy = np.round(px).astype(int), np.round(py).astype(int); ins = (ix >= 0) & (iy >= 0) & (ix < w) & (iy < h) & ((Nn * unitv(cam - P)).sum(1) > .06); ix, iy = np.clip(ix, 0, w - 1), np.clip(iy, 0, h - 1); ins &= pm[iy, ix] & (np.linalg.norm(pos[iy, ix] - P, axis=1) < sz * 1.2 + .004); j = np.where(ins)[0]
        if not len(j): continue
        q = P[j] + T[j] * sz; dq = q - cam; tx, ty = W / 2 + f * dq[:, 0] / dq[:, 1] - x0 - px[j], hor - f * dq[:, 2] / dq[:, 1] - y0 - py[j]; ln = np.hypot(tx, ty); bw = f * sz / zz[j] * stroke; mask = cv2.GaussianBlur(pm.astype(np.float32), (0, 0), .7); mask = np.clip(mask * 2 - .35, 0, 1); o = np.argsort(sd[j]); j2 = j[o]; fs = np.clip(ln[o] / (bw[o] + 1e-6), .35, 1.); ang = np.arctan2(ty, tx)[o] + (sd[j2] * 37 % 1 - .5) * .5
        S.dabs(px[j2], py[j2], ang, bw[o] * 2.9 * fs * (.7 + .7 * (sd[j2] * 91 % 1)), bw[o] * (.55 + .5 * (sd[j2] * 53 % 1)), Ub[iy[j2], ix[j2]], .82, bend=(sd[j2] * 17 % 1 - .5) * .5, tv=.055, jit=.030, hue=.010, mask=mask)
        if gloss:                                                    # a few loaded dabs of light where the sun glances off
            Hv = unitv(L + unitv(cam - P[j2])); sp = np.clip((Nn[j2] * Hv).sum(1), 0, 1) ** 26 * (s[iy[j2], ix[j2]] > .1); k = (sp > .30) & (sd[j2] * 71 % 1 < .30)
            if k.any(): S.dabs(px[j2][k], py[j2][k], ang[k], bw[o][k] * 2.6 * fs[k], bw[o][k] * .75 * sp[k] ** .5, tone.top, .40 * gloss ** .5 * sp[k] ** .5, tv=.05, jit=.01, mask=mask)
    S.c[..., :3] = np.clip(S.c[..., :3], 0, 1); C = S.c[..., :3]
    if decal is not None: m = cv2.GaussianBlur((id2 == decal[0]).astype(np.float32), (0, 0), .7)[..., None]; C = C * (1 - m) + decal[1][y0:y1, x0:x1] * (.66 + .36 * sm(cv2.GaussianBlur(s.astype(np.float32), (0, 0), 3), .05, .6))[..., None] * m
    # the pen: where one part ends and another begins, where the form turns sharply, round the silhouette
    aa = np.where(a > .5, id2, 0); jump = np.zeros((h, w), bool); crease = np.zeros((h, w), bool)
    for ax in (0, 1): df = np.diff(aa, axis=ax) != 0; dn = (np.take(N, range(1, N.shape[ax]), ax) * np.take(N, range(0, N.shape[ax] - 1), ax)).sum(-1) < .55; dp = np.abs(np.diff(np.linalg.norm(pos - cam, axis=-1), axis=ax)) > .03; sl = tuple(slice(0, -1) if i == ax else slice(None) for i in range(2)); sg = np.take(group, range(1, group.shape[ax]), ax); sg = (sg > 0) & (sg == np.take(group, range(0, group.shape[ax] - 1), ax)) & (np.take(aa, range(1, aa.shape[ax]), ax) > 0) & (np.take(aa, range(0, aa.shape[ax] - 1), ax) > 0); dp |= df & sg; dn &= ~sg; df &= ~sg; jump[sl] |= df; crease[sl] |= (dn | dp) & ~df
    nz = fbm((h, w), 34, seed + 5, 3); dk = lambda b: cv2.distanceTransform((~b).astype(np.uint8), cv2.DIST_L2, 5) if b.any() else np.full((h, w), 99., np.float32); wd = ink * (.45 + .95 * nz) * cv2.blur(np.maximum(inkw, 0), (5, 5)) * (1 - .30 * np.clip(s, 0, 1)); g = np.maximum(np.clip(wd * .5 + .5 - dk(jump), 0, 1), .75 * np.clip(wd * .36 + .45 - dk(crease), 0, 1)); C = mix(C, INK * .72 + C * .22, .86 * g)
    al = np.clip(np.maximum(a, np.where(dk(aa > 0) < 3, g, 0)), 0, 1)
    if water is not None: al = al * sm(pos[..., 2], water - .002, water + .004)
    if fog is not None: C = mix(C, fog[0], np.full((h, w), fog[1], np.float32))
    out = np.zeros((H, W, 4), np.float32); out[y0:y1, x0:x1, :3] = C * al[..., None]; out[y0:y1, x0:x1, 3] = al; return out
def unitv(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
