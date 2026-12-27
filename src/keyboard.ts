// A real piano on a MIDI cable. Once you have let the page use MIDI, it connects by itself from then on.
type On = { down: (key: number, v: number) => void; up: (key: number) => void; /** null: the piano is gone, and its pedal with it. */ pedal: (v: number | null) => void; wheel: (v: number) => void; /** The pianos that are plugged in. */ names: (n: string[]) => void; log: (type: string, data?: Record<string, unknown>, at?: number) => void };
type Nav = Navigator & { requestMIDIAccess?: () => Promise<MIDIAccess> };
export class Keyboard {
  private access: Promise<MIDIAccess> | null = null; private held = new Map<string, Map<number, { v: number; at: number }>>(); private was = ''; private half = false;
  constructor(private on: On) {}
  get possible() { return !!(navigator as Nav).requestMIDIAccess; }
  /** Connect without asking, if that was allowed before. */
  async again(ready: () => void) {
    if (!this.possible) return; try {
      const s = await navigator.permissions.query({ name: 'midi' as PermissionName }), go = () => { if (s.state === 'granted') void this.connect().then(ready, () => {}); }; s.addEventListener('change', go); go();
    } catch { /* this browser cannot tell, so wait to be asked */ }
  }
  /** Connect, which may ask. Gives the names of what is plugged in; what comes later is found by itself. */
  async connect() { this.access ??= (navigator as Nav).requestMIDIAccess!().then(m => { m.onstatechange = () => this.bind(m); return m; }, e => { this.access = null; throw e; }); return this.bind(await this.access); }
  private bind(m: MIDIAccess) {
    const names: string[] = [], here = new Set<string>(); m.inputs.forEach(i => { if (i.state === 'disconnected') return; here.add(i.id); names.push(i.name ?? 'keyboard'); i.onmidimessage = e => this.hear(i.id, e.data!, e.timeStamp); });
    for (const [id, keys] of this.held) if (!here.has(id)) { for (const k of [...keys.keys()]) this.lift(id, k, performance.now()); this.held.delete(id); this.on.pedal(null); }
    if (names.join() !== this.was) { this.was = names.join(); this.on.log('piano', { names }); } this.on.names(names); return names;
  }
  private lift(id: string, k: number, at: number) { const keys = this.held.get(id), n = keys?.get(k); this.on.up(k); if (!n) return; keys!.delete(k); this.on.log('note', { n: k, v: n.v, ms: Math.round(at - n.at), via: 'midi' }, n.at); }
  hear(id: string, [s, a, b]: ArrayLike<number> & Iterable<number>, at = performance.now()) {
    const c = s >> 4, keys = this.held.get(id) ?? new Map<number, { v: number; at: number }>(); this.held.set(id, keys);
    if (c === 9 && b) { if (keys.has(a)) this.lift(id, a, at); keys.set(a, { v: b, at }); this.on.down(a, b / 127); } else if (c === 8 || c === 9) this.lift(id, a, at);
    else if (c === 11 && a === 64) { this.on.pedal(b / 127); if (b >= 64 !== this.half) { this.half = b >= 64; this.on.log('pedal', { on: this.half, via: 'midi' }, at); } }
    else { if (c === 11 && a === 1) this.on.wheel(b / 127); if (c < 15) this.on.log('midi', { d: [s, a, b] }, at); }
  }
}
