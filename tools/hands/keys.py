# The keyboard the hands play on, in millimetres: x along the keys (0 = middle), y up, z towards the player, level with the white keys at rest.
# KB=string is the grand (src/string/parts.ts), tine and reed the electric pianos (src/scene/parts.ts, src/scene/reed/parts.ts), whose keys have other lengths behind the fallboard, and black ones that wander a little.
import os
KB=os.environ.get('KB','string'); W=23.56; NUDGE={1:-2.5,3:2.5,6:-3,8:0,10:3}
black=lambda m: m%12 in NUDGE
LO,HI,STEP,MID,OFF=dict(string=(21,108,0,0,26),tine=(28,100,13.8778,64,21.5),reed=(33,96,13.9888,64.5,19))[KB]
# Where white and black keys turn, how far down they go for each mm from there, the height of a black key, and how much further back it starts than on the grand.
BALW,BALB,DIPW,DIPB,BT,ZB,FALL=dict(string=(265.,265.,.037,.037,61.5,0.,404.),tine=(341.4,341.4,.046,.046,62.5,0.,404.),reed=(377.8,358.9,.0544,.0628,60.7,-6.,408.))[KB]
_w={}; k=-sum(not black(m) for m in range(21,LO))
for m in range(21,109): _w[m]=k; k+=not black(m)
def keyx(m): return (_w[m]-OFF)*W+W/2 if not black(m) else (m-MID)*STEP if STEP else (_w[m]-OFF)*W+NUDGE[m%12]
def bal(b): return BALB if b else BALW
def dip(b): return DIPB if b else DIPW
from pathlib import Path; STATIC=Path(__file__).resolve().parents[2]/'static'
def score(n): # a take on its own piano, or anything else as scores.ts wrote it out: "clair.reed", "evans-alone.tine"
    import json; f=STATIC/'takes'/f'{n}.json'; return json.load(open(f if f.exists() else f'out/{n}.score.json'))
def target(n): return str(STATIC/('takes' if (STATIC/'takes'/f"{n.split('.')[0]}.json").exists() else 'hands')/f'{n}.hands')
