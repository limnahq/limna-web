"""The camera that looks at the painted layers: every sheet stands at its own depth, is blurred by its distance from
the plane of focus and moves by its own parallax. Water, light and the last finish are here too."""
import math
import numpy as np, cv2
from brush import hexc, mix, sm, fbm
from scenery import W, H, PAD
def bokeh(img, r):
    """Round lens blur, a little brighter where light gathers."""
    if r < .45: return img
    if r < 1.6: return cv2.GaussianBlur(img, (0, 0), r * .55)
    n = 2 * int(math.ceil(r)) + 1; y, x = np.mgrid[:n, :n] - n // 2; k = np.clip(r + .5 - np.hypot(x, y), 0, 1).astype(np.float32); g = np.clip(img, 0, 1) ** 2.2; g[..., 3] = img[..., 3]; o = cv2.filter2D(g, -1, k / k.sum(), borderType=cv2.BORDER_REPLICATE); o[..., :3] = np.maximum(o[..., :3], 0) ** (1 / 2.2); 
    e = o[..., 3:]; return np.dstack([np.minimum(o[..., :3], 1), e]) if e.min() > .999 else np.dstack([np.maximum(cv2.filter2D(img[..., :3], -1, k / k.sum(), borderType=cv2.BORDER_REPLICATE), 0), e])
def place(sheet, z, cam=(0, 0, 0), hor=H / 2, F=1800.):
    """Sheet as seen after the camera has moved by cam = (right, up, forward) metres."""
    if z > 1e5: s, tx, ty = 1., 0., 0.
    else: s = z / (z - cam[2]); tx = -F * cam[0] / (z - cam[2]); ty = F * cam[1] / (z - cam[2])
    M = np.float32([[s, 0, W / 2 - s * (W / 2 + PAD) + tx], [0, s, hor - s * (hor + PAD) + ty]]); return cv2.warpAffine(sheet, M, (W, H), flags=cv2.INTER_LINEAR if s > .8 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE if z > 1e5 else cv2.BORDER_CONSTANT)
def over(a, b): return a * (1 - b[..., 3:]) + b[..., :3]
def glow(img, amount=.35, thr=.70, col=(1, .86, .58)):
    l = np.clip((img - thr) / (1 - thr), 0, 1) ** 1.5; s = cv2.resize(l, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); b = sum(cv2.GaussianBlur(s, (0, 0), k) * w for k, w in ((4, .45), (14, .35), (44, .30))); b = cv2.resize(b, (img.shape[1], img.shape[0])); return 1 - (1 - img) * (1 - np.clip(b * amount * np.array(col, np.float32), 0, 1))
def grade(a, frame=0, vig=.36, warm=1.):
    """Deep, slightly cool shadows, honey lights, soft shoulder, darker corners, fine grain."""
    l = a @ np.array([.3, .59, .11], np.float32); a = a + (np.array([-.010, .004, .016]) * (1 - sm(l, 0, .4))[..., None] + np.array([.022, .010, -.012]) * sm(l, .45, .95)[..., None]) * warm; l = l[..., None]; a = l + (a - l) * 1.08; a = np.where(a > .82, .82 + (1 - np.exp(-(a - .82) / .16)) * .16, a); y, x = np.mgrid[0:H, 0:W]; r = np.hypot((x / W - .5) * 1.10, (y / H - .47) * .95); a = a * (1 - vig * sm(r, .30, .80))[..., None]
    g = np.random.default_rng(frame).standard_normal((H, W)).astype(np.float32); g = cv2.GaussianBlur(g, (0, 0), .7) * 1.6; return np.clip(a + (g * .010)[..., None], 0, 1).astype(np.float32)
