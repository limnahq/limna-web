"""The 3D pictures of the film: which figure, which camera, which light. Run by still.py in a process of its own:
    python _film/blend.py hand cache/hand.exr"""
import os, sys, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); K = 2                      # rendered at twice the size
def hand_pose(): return (.108, .452, .006), (-.10, .150, -.14)                                           # where the phone is held and how it is tilted
HAND = dict(cam=(0, 0, 0.), f=1800., hor=540., sun=(-.72, -.50, .50))
def matrix(loc, rot):
    cx, sx, cy, sy, cz, sz = (g(a) for a in rot for g in (math.cos, math.sin)); X, Y, Z = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]), np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]), np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]); return Z @ Y @ X, np.array(loc)
def screen_corners():
    """The four corners of the glass in the picture, for laying the app on it."""
    from models import SCREEN
    R, t = matrix(*hand_pose()); P = np.array([(x, -.0006, z) for x, z in SCREEN]) @ R.T + t; h = HAND; return np.column_stack([960 + h["f"] * P[:, 0] / P[:, 1], h["hor"] - h["f"] * P[:, 2] / P[:, 1]])
def shoot_hand(path, tap=.35):
    from models import reset, phone, hand, camera, sun, shoot
    reset(); p = phone(); p.at(*hand_pose()); hand(tap, p.e); h = HAND; camera(h["cam"], h["f"] * K, h["hor"] * K, (1920 * K, 1080 * K)); sun(h["sun"]); shoot(path, (980 * K, 40 * K, 1920 * K, 1080 * K), 20); np.save(path.replace(".exr", "-quad.npy"), screen_corners())
SENS = dict(cam=(0, 0, .1143), f=1800., hor=230., sun=(-.72, -.50, .50), at=((1330 - 960) * .857 / 1800, .857, 0.))
def shoot_sensor(path):
    from models import reset, sensor, camera, sun, shoot
    reset(); sensor().at(SENS["at"], (0, .035, 0)); h = SENS; camera(h["cam"], h["f"] * K, h["hor"] * K, (1920 * K, 1080 * K)); sun(h["sun"]); shoot(path, (1180 * K, 40 * K, 1480 * K, 940 * K), 20)
ROBIN = ((0, .0, .32), (0, .02, -.10), (0, -.03, -.62), (0, .20, .30))                                  # looks ahead, starts to turn, looks at us, bows
def shoot_buoy(path, i=0):
    from models import buoy, robin, reset, camera, sun, shoot, bpy
    from pond import SUN, EYE, BX, BZ
    reset(); f = buoy(); f.at((BX, BZ, .030), (.02, -.045, .42)); r = robin(); bpy.context.view_layer.update(); r.at(f.e.matrix_world @ f.tip, ROBIN[int(i)], 1.38); camera(EYE, 3600, 430, (3840, 2160)); sun(SUN); shoot(path, (2300, 600, 3300, 2160), 24)
if __name__ == "__main__": globals()["shoot_" + sys.argv[1]](os.path.abspath(sys.argv[2]), *map(float, sys.argv[3:]))
