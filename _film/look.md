# The look: what was wrong and what changed

Measured on the six summer, autumn and winter reference frames and on the three earlier stills (lightness 0–100).

| | References | Earlier stills | The pond now |
|---|---|---|---|
| Median lightness | 42–73 | 68–80 | 49 |
| Darkest tones (2 %) | 9–31 | 27–40 | 14 |
| Colour strength, mean (without the snow frame) | 17–27 | 15–30 | 24 |

| Difference | Fix |
|---|---|
| Everything lay in milky haze, no real darks | Haze only on the far wood. Dark oak, dark water, dark near grass |
| Smooth gradients, noise for texture | A brush engine (`brush.py`): every surface is laid stroke by stroke with bristles and running-dry ends |
| Soft shading on figures | Flat planes of shade, half tone and sun with a brushed edge, strokes fixed to the 3D surface, pen lines (`figure.py`) |
| "Lollipop" trees with even speckle | Foliage blocked in as dark mass, middle, light, clump by clump (`crown`) |
| Hard patches of light on figures read as camouflage; black outlines of one width | Light follows the form (`shape` in `scenery.py`), brown pen lines, thin in the light and heavier below |
| A camera vignette and the same yellow light in every shot | No vignette, and light of its own for each scene (`TONE` in `film.py`) |
| Empty foreground | Grass, poppies, cornflowers and a birch spray close to the lens, out of focus |
| Nothing lived-in | Farmhouse with smoke, bicycle, jetty, thermos and cup, boots, dog, robin, water lilies |
| Subject small and far away, caption in a corner | Closer and slightly from above; the words are part of the picture, behind the grass |

The brush texture is deliberately stronger than in the references (the brief asks for it on every surface).

**Method:** painted sheets stand at their own depth in front of a camera (`scenery.py`, `shots.py`, `plane.py`).
The buoy and the robin are 3D models lit in Blender/Cycles (`models.py`).
Type: Fraunces Italic, softest setting, SIL Open Font License (`assets/Fraunces-OFL.txt`).
The hand with the phone and the soil sensor are 3D as well (`blend.py`); the farmer, the dog and the fields are painted (`parts.py`, `still.py`).
In the film (`film.py`) every loose thing is a sheet of its own (`loose.py`), bent by wind, water and hands for each frame (`live.py`): the camera moves on every frame, figures on every second.
