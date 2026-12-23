export class Surface {
  x: CanvasRenderingContext2D; w = 0; h = 0; dpr = 1;
  constructor(readonly el: HTMLCanvasElement) { this.x = el.getContext('2d')!; }
  /** Match the backing store to the element. Returns false while it has no size. */
  fit() { const w = this.el.clientWidth, h = this.el.clientHeight, d = Math.min(2, devicePixelRatio); if (!w || !h) return false; if (this.el.width !== Math.round(w * d) || this.el.height !== Math.round(h * d)) { this.el.width = Math.round(w * d); this.el.height = Math.round(h * d); } this.w = w; this.h = h; this.dpr = d; this.x.setTransform(d, 0, 0, d, 0, 0); this.x.clearRect(0, 0, w, h); return true; }
}
let day = false; export const setDay = (d: boolean) => { day = d; };
export const ink = (a: number) => day ? `rgba(48,30,24,${a})` : `rgba(245,236,220,${a})`;
export const glowMode = (): GlobalCompositeOperation => day ? 'multiply' : 'lighter';
export const isDay = () => day;
export const FONT = 'Figtree, system-ui, sans-serif';
export const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
export const gold = '#f2bf4a', blue = '#6f9be8';
