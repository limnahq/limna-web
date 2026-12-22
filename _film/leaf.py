"""Turning a leaf in the book: the picture is a page, held at the left, that is lifted by its lower right corner and rolled over.
The page bends round a cylinder; for every point of the frame the line of sight is followed down to the first paper it meets."""
import math
import numpy as np, cv2
from live import clamp, hexc, fbm
SS = 2; FAR = 1.75                                                   # drawn at twice the size; the eye is this many page widths above
_G = {}
def ground(h, w):
    """Places in the frame in page widths, and the paper of the back of the page."""
    if (h, w) not in _G:
        y, x = np.mgrid[0:h * SS, 0:w * SS].astype(np.float32); g = (fbm((270, 480), 70, 5, 4) - .5) * .12 + (fbm((270, 480), 16, 6, 3, (3., .5)) - .5) * .09; _G[h, w] = (x + .5) / (w * SS), (y + .5) / (w * SS), (hexc("#F2E4C2") * (1 + cv2.resize(g.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)[..., None])).astype(np.float32)
    return _G[h, w]
def turn(A, B, e):
    """Page A turned over to e = 0..1, page B lies under it. Both are pictures 0..1 of the same size."""
    if e <= 0: return A
    if e >= 1: return B
    h, w = A.shape[:2]; X, Y, paper = ground(h, w); H_ = h / w; A, B = A.astype(np.float32), B.astype(np.float32)
    u = .45 * e * e * (3 - 2 * e) + .55 * e; al = math.radians(27 - 19 * u); dx, dy = math.cos(al), math.sin(al); r = .03 + .18 * math.sin(math.pi * min(u * .82 + .02, 1.)) ** .9; c1 = dx + H_ * dy; c = c1 - .02 + (-1.16 * r - c1 + .02) * u     # where the page leaves the book, how wide it bends
    cx, cy = .5, H_ / 2; k = -((X - cx) * dx + (Y - cy) * dy) / FAR; s0 = X * dx + Y * dy - c
    def ray(z): q = (FAR - z) / FAR; return cx + (X - cx) * q, cy + (Y - cy) * q
    px = lambda d: np.clip(d * w * SS * .5 + .5, 0, 1)                # soft edge, one point wide
    def inside(U, V): return px(np.minimum(np.minimum(U, 1 - U), np.minimum(V, H_ - V)) + 1. / w)
    def look(P, U, V): return cv2.remap(P, U * w - .5, V * w - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    warm = np.array([1.06, 1.0, .90], np.float32)
    def lit(C, v): return C * (v[..., None] ** (2 - warm))            # shade falls warm
    # the next page, in the shadow of the one that is turned
    d = np.maximum(s0 - r * .75, 0); O = lit(cv2.resize(B, (w * SS, h * SS), interpolation=cv2.INTER_LINEAR), 1 - .50 * np.exp(-(d / (.45 * r + .02)) ** 1.1) - .10 * np.exp(-d / .30) * (1 - u))
    a2, b2 = k * k + 1, s0 * k - r; D = b2 * b2 - a2 * s0 * s0; ok = D > 0; root = np.sqrt(np.maximum(D, 0)); rest = c1 - c - math.pi * r; Ab = cv2.GaussianBlur(A, (0, 0), w / 480)
    def bend(sign):
        z = (-b2 + sign * root) / a2; s = s0 + k * z; f = np.arctan2(s / r, 1 - z / r); U, V = ray(z); t = r * f - s; U, V = (U + t * dx).astype(np.float32), (V + t * dy).astype(np.float32); return f, U, V, inside(U, V) * ok * (f >= 0)
    def edge(U, V): return np.exp(-(np.minimum(np.minimum(U, 1 - U), np.minimum(V, H_ - V)) * w / 1.7) ** 2)[..., None] * .75       # a thin pen line round the page
    def back(U, V): q = edge(U, V); return look(paper, U, V) * (.86 + .14 * look(Ab, U, V)) * (1 - q) + hexc("#5A4326") * q
    f, U, V, m2 = bend(1); C2 = lit(back(U, V), np.clip(.62 - .16 * np.sin(f) - .42 * np.cos(f), .30, 1.05)) + (.07 * np.exp(-((f - 2.3) / .30) ** 2))[..., None] * warm; m3 = None
    if rest > 0: U, V = ray(2 * r); s = U * dx + V * dy - c; t = math.pi * r - 2 * s; U, V = (U + t * dx).astype(np.float32), (V + t * dy).astype(np.float32); m3 = inside(U, V) * px(-s + 1.5 / w); C3 = back(U, V) * 1.03
    # its shadow on what lies under it, on the flat part and on the inside of the bend alike
    M = np.maximum(m2, m3) if m3 is not None else m2; q = 8; Ms = cv2.resize(M.astype(np.float32), (w * SS // q, h * SS // q), interpolation=cv2.INTER_AREA); g = r * w * SS / q; Ms = np.pad(Ms, 40, mode="edge"); Ms = cv2.warpAffine(cv2.GaussianBlur(Ms, (0, 0), .30 * g), np.float32([[1, 0, -.22 * g], [0, 1, .20 * g]]), Ms.shape[::-1], borderMode=cv2.BORDER_REPLICATE)[40:-40, 40:-40]; under = 1 - .50 * cv2.resize(Ms, (w * SS, h * SS), interpolation=cv2.INTER_LINEAR)
    m = px(-s0 + .5 / w)[..., None]; O = O * (1 - m) + lit(cv2.resize(A, (w * SS, h * SS), interpolation=cv2.INTER_LINEAR), under) * m                  # the part that still lies flat
    f, U, V, m1 = bend(-1); q = np.exp(-((1 - U) * w / 1.7) ** 2)[..., None] * .75; C = lit(look(A, U, V), np.clip(.54 + .26 * np.sin(f) + .46 * np.cos(f), .25, 1.08) * under) * (1 - q) + hexc("#5A4326") * q; m = m1[..., None]; O = O * (1 - m) + C * m
    m = m2[..., None]; O = O * (1 - m) + C2 * m
    if m3 is not None: m = m3[..., None]; O = O * (1 - m) + C3 * m
    return cv2.resize(O.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
