// Written by tools/pianist/jarrett/pack.py: his bones as they lie in his file, and how far the poses his clothes were tried on in are from the seated one. `nod` goes from the hips up to the head, in degrees, each against the bone below.
export const SPINE = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'head'];
export const AT: Record<string, [number, number, number]> = { 'root': [0.0, -130.73, 1100.58], 'spine05': [-0.0, -101.31, 1037.77], 'spine04': [0.0, -26.35, 1084.83], 'spine03': [-0.0, 41.81, 1082.83], 'spine02': [0.0, 100.52, 1091.58], 'spine01': [-0.0, 240.63, 1090.78], 'neck01': [0.0, 423.5, 964.69], 'neck02': [0.0, 446.97, 948.2], 'head': [0.0, 506.51, 893.61], 'clavicle.L': [-23.01, 348.84, 978.05], 'upperarm01.L': [-190.97, 313.49, 951.26], 'lowerarm01.L': [-260.21, 78.15, 887.78], 'upperleg01.L': [-100.61, -112.0, 1046.0], 'lowerleg01.L': [-195.39, -161.83, 629.85], 'foot.L': [-112.0, -588.0, 640.0], 'clavicle.R': [23.01, 348.84, 978.05], 'upperarm01.R': [190.97, 313.49, 951.26], 'lowerarm01.R': [260.21, 78.15, 887.78], 'upperleg01.R': [100.61, -112.0, 1046.0], 'lowerleg01.R': [129.19, -182.89, 623.14], 'foot.R': [70.0, -588.0, 478.0] };
export const WRIST = { L: [-172.0, 90.0, 642.0], R: [172.0, 90.0, 642.0] };
/** The middle of his skull. */
export const SKULL: [number, number, number] = [0.0, 556.24, 892.71];
export type Shape = { shift: number[]; nod: number[]; clav: number[]; foot: number[]; knee: number[][]; elbow: number; spine: number };
export const POSES: Record<'sit' | 'dive' | 'back' | 'rise' | 'stand', Shape> = {
  sit: { shift: [0.0, 0.0, 0.0], nod: [-0.0, -0.0, -0.0, -0.0, -0.0, -0.0, -0.0, -0.0, -0.0], clav: [0.0, 0.0], foot: [-112.0, -588.0, 640.0], knee: [[-0.34, 1.0, -0.6], [0.24, 1.0, -0.6]], elbow: 84.2, spine: 33.0 },
  dive: { shift: [0.0, 15.77, -2.95], nod: [-16.0, -5.0, -5.0, -6.0, -5.0, -6.0, -9.0, -12.0, -12.0], clav: [0.0, 0.0], foot: [-112.0, -588.0, 640.0], knee: [[-0.34, 1.0, -0.6], [0.24, 1.0, -0.6]], elbow: 131.9, spine: 60.0 },
  back: { shift: [0.0, -12.94, -66.09], nod: [12.0, 5.0, 6.0, 6.0, 6.0, 2.0, 1.0, 6.0, 8.0], clav: [8.0, 3.0], foot: [-112.0, -588.0, 640.0], knee: [[-0.34, 1.0, -0.6], [0.24, 1.0, -0.6]], elbow: 26.6, spine: 8.0 },
  rise: { shift: [0.0, 102.96, -141.68], nod: [-1.0, -2.0, -1.0, -2.0, -1.0, -3.0, -7.0, -13.0, -12.0], clav: [0.0, 0.0], foot: [-118.0, -588.0, 690.0], knee: [[-0.24, 0.5, -1.0], [0.38, 0.5, -1.0]], elbow: 99.5, spine: 42.0 },
  stand: { shift: [0.0, 216.0, -134.0], nod: [-0.0, -2.0, -1.0, -2.0, -1.0, -2.0, -8.0, -18.0, -16.0], clav: [0.0, 0.0], foot: [-120.0, -588.0, 770.0], knee: [[-0.2, 0.2, -1.0], [0.38, 0.2, -1.0]], elbow: 58.8, spine: 41.0 },
};
