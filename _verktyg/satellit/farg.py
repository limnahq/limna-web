"""Two real Sentinel-2 scenes, same crop, same tone curve. No generated pixels."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = sys.argv[1]
W, H = 4340, 2441


def sea_mask():
    r = np.load('sat/gron-B04.npy').astype(np.float32)
    m = Image.fromarray(((r < 170) * 255).astype(np.uint8)).resize((W // 5, H // 5), Image.BOX).point(lambda v: 255 if v > 140 else 0).filter(ImageFilter.MedianFilter(5))
    ImageDraw.floodfill(m, (20, 300), 128)
    m = m.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MinFilter(3)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(9))
    return np.asarray(m, np.float32)[..., None] / 255


SEA = sea_mask()


def grade(k):
    b = [np.load(f'sat/{k}-{c}.npy').astype(np.float32) for c in ('B04', 'B03', 'B02')]
    haze = {'gron': (60, 120, 75), 'torr': (60, 130, 60)}[k]
    a = np.stack([(x - d) / (3050 * g) for x, d, g in zip(b, haze, (1.0, .97, .98))], -1)
    a = np.clip(a, 0, None)
    a = a * 1.5 / (1 + .5 * a)                                    # soft shoulder: bright roofs and sand do not clip
    a = np.clip(a, 0, 1) ** (1 / 1.72)
    l = a @ np.array([.3, .59, .11], np.float32)
    a = l[..., None] + (a - l[..., None]) * 1.28
    a[..., 0] *= 1.02; a[..., 2] *= .93                           # a touch warmer
    a = np.clip(a, 0, 1)
    a = a * .6 + (a * a * (3 - 2 * a)) * .4                       # contrast
    sea = np.clip(l, 0, 1)[..., None] * np.array([.32, .62, .62], np.float32) * .7 + np.array([.012, .055, .06], np.float32)
    a = a * (1 - SEA) + sea * SEA                                 # same calm sea in both, so only the land changes
    print(k, a.mean((0, 1)).round(3))
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


for k in ('gron', 'torr'):
    im = grade(k)
    ch = round(W * 9 / 16)
    wide = im.crop((0, 0, W, min(H, ch)))
    for w, q in ((3000, 66), (1920, 74), (1280, 74)):
        wide.resize((w, round(w * 9 / 16)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 70, 2)).save(f'{OUT}/skane-{k}-{w}.webp', quality=q, method=6)
    x0 = 1390                                                     # phone: Lund and the fields around it, near native 10 m
    tall = im.crop((x0, 0, x0 + 1350, H))
    for w, q in ((1350, 68), (900, 72)):
        tall.resize((w, round(w * H / 1350)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 70, 2)).save(f'{OUT}/skane-{k}-hog-{w}.webp', quality=q, method=6)
