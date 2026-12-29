// The plan of the jazz club: where its walls, its stage, its bar and its people are. Millimetres; room.ts builds it.
/** What a surface is made of, as src/scene/club.ts draws it. */
export const KIND = { paint: 0, velvet: 1, brick: 2, wood: 3, leather: 4, cloth: 5, bottle: 6, metal: 7, lino: 8, glow: 9, mirror: 10, picture: 11, skin: 12, hair: 13, silk: 14, felt: 15, ceiling: 16, shade: 17, linen: 18, drink: 19, paper: 20, enamel: 21, candle: 22, glassy: 23, stage: 24 } as const;
export const ROOM = {
  left: -3300, right: 6300, back: -3400, front: 6600, /** The ceiling, above the boards of the stage, and how high those lie over the floor. */ high: 2980, step: 190,
  /** Its right edge, its front edge, and the corner between them, which is cut off. */ stage: { right: 2250, front: 2500, turn: [1450, 1750] },
  /** From the front on his left round the corner and across behind the piano. `off`: how far it hangs from the walls. */ curtain: { front: 2620, end: 2700, turn: 700, off: 240 },
  bar: { from: -2300, to: 3700, face: 5180 }, sign: [-700, 2500],
  /** Where the tables are, the colour of the cloth if there is one, and who sits there, `on` degrees round from the side away from the stage. */
  tables: [
    [3330, 1390, 0, [{ who: 'suit', on: 14 }, { who: 'lap', on: -74, far: 660 }]],
    [3380, -1330, 0x7a1512, [{ who: 'chin', on: -6 }, { who: 'folded', on: 74, far: 770 }]],
    [3130, 2980, 0x7a1512, [{ who: 'smoker', on: 4, far: 646 }]],
    [1330, 3480, 0, [{ who: 'fist', on: 12 }, { who: 'dress', on: -78, far: 660, flip: true }]],
    [-480, 3600, 0x7a1512, [{ who: 'suit', on: -4, flip: true }, { who: 'lap', on: 80, far: 660, flip: true }]],
    [-2160, 3560, 0, [{ who: 'smoker', on: -16, flip: true }]],
    [4780, -2390, 0, [{ who: 'chin', on: 24, flip: true }]],
    [4720, -960, 0, [{ who: 'folded', on: 8, far: 780 }]],
    [4760, 1010, 0x7a1512, [{ who: 'chin', on: -10, flip: true }]],
    [5260, 2480, 0, [{ who: 'suit', on: 24, bench: true, far: 630, turn: -90 }, { who: 'dress', on: 70, bench: true, far: 907 }]],
    [5260, 3640, 0, [{ who: 'folded', on: 70, bench: true, far: 768 }]],
  ],
  stools: [{ x: -1700, who: 'stool' }, { x: -900 }, { x: -60, who: 'stool', flip: true, turn: 0.2 }, { x: 860 }, { x: 1700, who: 'stool', turn: -0.25 }, { x: 2600 }],
};
