"""Generate the figure and smoke collision field for the browser."""

from comb import style
from mesh import model, rig, sphere, write
from portrait import eyes, face, frames
from tailor import coat_body, shirt, sleeves, trousers

if __name__ == "__main__":
    rig()
    head = face()
    eyes(head)
    frames()
    hair = style(head)
    coat_body()
    shirt()
    sleeves()
    trousers()
    # The paper and ash are swept against the final lip position by cigarette.ts.
    sphere("cigarette", model["mouth"], [1, 1, 1], "head", m=3, n=2)
    write(hair)
