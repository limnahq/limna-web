"""Lettering: Fraunces Italic at its softest (SIL Open Font License), set large, as a mask to paint through."""
import os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FONT = os.path.join(HERE, "assets", "Fraunces-Limna-Italic.ttf")
def lines(txt, x, y, em, lead=1.02, size=(2160, 1320), ss=3, track=0.):
    """Mask 0..1 of the lines; (x, y) = left end of the first baseline."""
    f = ImageFont.truetype(FONT, int(em * ss)); im = Image.new("L", (size[0] * ss, size[1] * ss)); d = ImageDraw.Draw(im); box = []
    for i, l in enumerate(txt.split("\n")): p = (x * ss, (y + i * em * lead) * ss); d.text(p, l, font=f, fill=255, anchor="ls"); b = d.textbbox(p, l, font=f, anchor="ls"); box.append([v / ss for v in b])
    return np.asarray(im.resize(size, Image.LANCZOS), np.float32) / 255, np.array(box)
