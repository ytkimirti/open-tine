# The keyboard of the app, in millimetres: x along the keys (0 = middle), y up, z towards the player. Same numbers as src/string/parts.ts.
import numpy as np
W=23.56; NUDGE={1:-2.5,3:2.5,6:-3,8:0,10:3}
black=lambda m: m%12 in NUDGE
_w=[0]
for m in range(21,109): _w.append(_w[-1]+(not black(m)))
def keyx(m): i=m-21; return (_w[i]-26)*W+(NUDGE[m%12] if black(m) else W/2)
