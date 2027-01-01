// Pictures for the graphics card, unpacked by the browser on a thread of its own. What an <img> holds is unpacked by the page, in the middle of the first drawing that needs it: for the man that was 150 ms in which nothing moved.
// The unpacked copy (20 MB for his face) is let go the moment the card has it. Should the card lose everything, or be given its room back, the picture is fetched once more, as a rule from the browser's own store.
import * as THREE from 'three'; import { fileAt } from '../files.ts';
/** WebKit before 17 turns such a picture the wrong way round. There it is done as before. */
const apple = typeof navigator !== 'undefined' && navigator.vendor?.startsWith('Apple') && !(+(/(?:Version\/| OS )(\d+)/.exec(navigator.userAgent)?.[1] ?? 0) >= 17), able = typeof createImageBitmap === 'function' && !apple;
export class Picture extends THREE.Texture {
  private constructor(private path: string) { super(); }
  /** Fetches one. `seen`: its colours are to look as they do in the file, and are not numbers. */
  static async of(path: string, seen = false, set: (p: Picture) => void = () => {}) { const p = new Picture(path); if (seen) p.colorSpace = THREE.SRGBColorSpace; set(p); return p.open(); }
  /** Has its pixels at hand for the card, again if they were let go. */
  async open(): Promise<this> {
    if (this.image || this.gone) return this; const at = fileAt(this.path); let image: ImageBitmap | HTMLImageElement | null = null;
    if (able) try { const r = await fetch(at, { priority: 'low' }); if (!r.ok) throw new Error(at); image = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); this.flipY = false; this.onUpdate = () => (image as ImageBitmap).close(); } catch { image = null; }
    image ??= await new THREE.ImageLoader().loadAsync(at); if (this.gone) { (image as ImageBitmap).close?.(); return this; } if (image instanceof HTMLImageElement) { this.flipY = true; this.onUpdate = null; } this.image = image; this.needsUpdate = true; return this;
  }
  /** Takes it off the card, until it is opened again. */
  rest() { this.dispose(); this.image = null; (this as { version: number }).version = 0; }
  /** Nobody needs it any more. */
  leave() { (this.image as ImageBitmap | null)?.close?.(); this.rest(); this.gone = true; } gone = false;
}
