// How well the page runs on this computer, and how busy that computer is, written into the same log as what is done here (src/usage.ts): one `perf` line every ten seconds, and one of
// its own for whatever took too long. Measuring must not be felt: it adds up numbers, and asks the graphics card for the time of only one picture a second.
import { about, log, recording } from './usage.ts'; import { round, spread } from './spread.ts';
/** What a piano says about its last picture. */
export type Picture = { /** Seconds the screen leaves for one picture. */ beat: number; every: number; scale: number; take?: string; calls: number; tris: number; programs: number; textures: number; geometries: number; w: number; h: number };
/** What the sound engine says it did since it was last asked: ms of work and of sound, the longest single piece, and how often and how long the speakers got nothing. */
export type Strain = { work: number; sound: number; worst: number; slips: number; lost: number };
type Page = { gl: () => WebGL2RenderingContext; picture: () => Picture; ctx: () => AudioContext | null; strain: () => Strain; piano: () => string; settings: () => Record<string, unknown> };
const EVERY = 10_000, KB = (b: number) => Math.round(b / 1024);
/** Remember when something was ready, for the line about how the page came up. */
export const mark = (name: string) => { if (recording() && !performance.getEntriesByName(`tine:${name}`).length) performance.mark(`tine:${name}`); };

/** Asks the graphics card how long it worked on a picture. Only some browsers let it, and the answer comes a few pictures later. */
class Card {
  private ext = new WeakMap<WebGL2RenderingContext, { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null>(); private open: WebGL2RenderingContext | null = null; private asked: { gl: WebGL2RenderingContext; q: WebGLQuery; at: number } | null = null; private last = 0; ms: number[] = [];
  begin(gl: WebGL2RenderingContext) {
    this.read(); const t = performance.now(); if (this.asked || t - this.last < 1000) return; let x = this.ext.get(gl); if (x === undefined) this.ext.set(gl, x = gl.getExtension('EXT_disjoint_timer_query_webgl2')); const q = x && gl.createQuery(); if (!x || !q) return; this.last = t; gl.beginQuery(x.TIME_ELAPSED_EXT, q); this.asked = { gl, q, at: t }; this.open = gl;
  }
  /** `drew`: something was drawn, so the answer means something. */
  end(drew: boolean) { const gl = this.open; if (!gl) return; this.open = null; gl.endQuery(this.ext.get(gl)!.TIME_ELAPSED_EXT); if (!drew) { gl.deleteQuery(this.asked!.q); this.asked = null; } }
  private read() { const a = this.asked; if (!a) return; const { gl, q } = a, x = this.ext.get(gl)!, waited = performance.now() - a.at; if (waited < 150) return; /* asking makes the page wait a little too */ if (gl.isContextLost() || waited > 3000) { gl.deleteQuery(q); this.asked = null; return; } if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(x.GPU_DISJOINT_EXT)) this.ms.push(gl.getQueryParameter(q, gl.QUERY_RESULT) as number / 1e6); gl.deleteQuery(q); this.asked = null; }
}
/** The same small sum over and over on a thread of its own. It takes longer when other programs keep the processor busy or it has been slowed down by heat, in any browser. */
const SUM = `onmessage=()=>{const r=[];let x=1;for(let k=0;k<3;k++){const t=performance.now();for(let i=0;i<1500000;i++)x=Math.imul(x^i,1664525)+1013904223|0;r.push(performance.now()-t)}postMessage([Math.min(...r),Math.max(...r),x])}`;
const watch = (type: string, f: (e: PerformanceEntry) => void, more: object = {}) => { try { if (!PerformanceObserver.supportedEntryTypes.includes(type)) return false; new PerformanceObserver(l => l.getEntries().forEach(f)).observe({ type, buffered: true, ...more }); return true; } catch { return false; } };

export class Meter {
  readonly card = new Card(); private on = false; private page!: Page; private since = 0; private skipped = 0; private away = true; private drew = false;
  private gaps: number[] = []; private work: number[] = []; private parts = [0, 0, 0, 0]; private still = 0; private late = 0; private over = 0;
  private long = { n: 0, ms: 0, max: 0 }; private touches = { n: 0, max: 0 }; private lines = 0; private sum: [number, number] | null = null; private states: Record<string, number> = {}; private state = ''; private stateAt = 0; private charge: { level: number; charging: boolean } | null = null; private lcp = 0;
  /** After every beat of the screen: ms since the one before, and what was spent on the keys, the hands and him, the picture, and the rest of the page. */
  picture(gap: number, keys: number, figures: number, stage: number, rest: number, drew: boolean) {
    if (!this.on) return; const all = keys + figures + stage + rest; this.work.push(all); this.parts[0] += keys; this.parts[1] += figures; this.parts[2] += stage; this.parts[3] += rest;
    // Only the time between two pictures that both were drawn says anything about how it looked.
    if (drew && this.drew && !this.away) { this.gaps.push(gap); const p = this.page.picture(), goal = p.beat * p.every * 1000; if (gap > goal * 1.5) { this.late++; this.over += gap - goal; } if (gap > 250) this.slow('freeze', { ms: Math.round(gap), work: Math.round(all) }); } else if (!drew) this.still++;
    this.drew = drew; this.away = false;
  }
  /** Something of its own took too long. At most twenty of them between two lines. */
  private slow(type: string, data: Record<string, unknown>, when?: number) { if (this.lines++ < 20) log(type, data, when); }
  start(page: Page) {
    if (!recording()) return; this.on = true; this.page = page; this.since = performance.now(); document.addEventListener('visibilitychange', () => { this.away = true; if (document.hidden) this.tell(true); else this.clear(); });
    // Where the time went when the page stood still, down to the function, where the browser says so.
    const frames = watch('long-animation-frame', e => { const f = e as PerformanceEntry & { blockingDuration: number; renderStart: number; scripts: { duration: number; invoker: string; sourceURL: string; sourceFunctionName: string; sourceCharPosition: number; forcedStyleAndLayoutDuration: number }[] }; this.add(f.duration); if (f.duration >= 150) this.slow('slow', { ms: Math.round(f.duration), blocked: Math.round(f.blockingDuration), scripts: [...f.scripts].sort((a, b) => b.duration - a.duration).slice(0, 3).map(s => ({ ms: Math.round(s.duration), by: s.invoker?.slice(0, 80), at: `${s.sourceURL.split('/').pop()?.split('?')[0]}:${s.sourceCharPosition}`, name: s.sourceFunctionName || undefined, layout: Math.round(s.forcedStyleAndLayoutDuration) || undefined })) }, f.startTime); }); if (!frames) watch('longtask', e => { this.add(e.duration); if (e.duration >= 150) this.slow('slow', { ms: Math.round(e.duration) }, e.startTime); });
    // How long a click or key took until it showed.
    watch('event', e => { const v = e as PerformanceEventTiming & { interactionId?: number }; if (!v.interactionId) return; this.touches.n++; this.touches.max = Math.max(this.touches.max, v.duration); if (v.duration >= 100) this.slow('lag', { name: v.name, ms: Math.round(v.duration), waited: Math.round(v.processingStart - v.startTime), work: Math.round(v.processingEnd - v.processingStart), ...about(v.target as Element | null) }, v.startTime); }, { durationThreshold: 40 });
    watch('largest-contentful-paint', e => { this.lcp = e.startTime; }); this.computer(); /* asking the card for its name waits for all it is making ready just then, so not before the first picture */ { const ask = () => { if (performance.getEntriesByName('tine:drawn').length || performance.now() > 3e4) void this.device(); else setTimeout(ask, 400); }; ask(); } setInterval(() => { this.ask?.(); this.tell(); }, EVERY);
    let told = false; const loaded = () => { if (!told) { told = true; this.loaded(); } }; const wait = setInterval(() => { if (!performance.getEntriesByName('tine:drawn').length && performance.now() < 60_000) return; clearInterval(wait); setTimeout(loaded, 4000); }, 500); addEventListener('pagehide', loaded);
  }
  private add(ms: number) { this.long.n++; this.long.ms += ms; this.long.max = Math.max(this.long.max, ms); }
  private ask: (() => void) | null = null;
  /** How busy the whole computer is, all programs together, as far as the browser tells. */
  private computer() {
    type Pressure = new (f: (r: { state: string; time: number }[]) => void) => { observe: (what: string, o: { sampleInterval: number }) => Promise<void> }; const P = (globalThis as { PressureObserver?: Pressure }).PressureObserver;
    if (P) try { void new P(r => { const s = r[r.length - 1].state, t = performance.now(); this.hold(t); if (s !== this.state) { log('busy', { state: s, from: this.state || undefined }); this.state = s; } }).observe('cpu', { sampleInterval: 2000 }).catch(() => {}); } catch { /* not allowed here */ }
    try { const w = new Worker(URL.createObjectURL(new Blob([SUM], { type: 'text/javascript' }))); w.onmessage = ({ data }) => { this.sum = [round(data[0], 2), round(data[1], 2)]; }; this.ask = () => { if (!document.hidden) w.postMessage(0); }; this.ask(); } catch { /* no threads here */ }
    void (navigator as { getBattery?: () => Promise<EventTarget & { level: number; charging: boolean }> }).getBattery?.().then(b => { this.charge = b; b.addEventListener('chargingchange', () => log('power', { charging: b.charging, level: b.level })); }).catch(() => {});
  }
  private hold(t: number) { if (this.state) this.states[this.state] = (this.states[this.state] ?? 0) + t - Math.max(this.stateAt, this.since); this.stateAt = t; }
  private clear() { this.since = performance.now(); this.gaps = []; this.work = []; this.parts = [0, 0, 0, 0]; this.still = this.late = this.over = this.lines = 0; this.long = { n: 0, ms: 0, max: 0 }; this.touches = { n: 0, max: 0 }; this.states = {}; this.card.ms = []; }
  /** The line about the last ten seconds. While nothing moves one a minute is enough. */
  private tell(leaving = false) {
    const t = performance.now(), ms = t - this.since; if (document.hidden && !leaving || ms < 1000) return; const n = this.work.length, s = this.page.strain(), ctx = this.page.ctx(), sounding = ctx?.state === 'running'; if (!this.gaps.length && !this.long.n && !leaving && ++this.skipped % 6) return this.clear(); this.skipped = 0; this.hold(t); const p = this.page.picture(), heap = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize, total = Object.values(this.states).reduce((a, b) => a + b, 0), sum = this.work.reduce((a, b) => a + b, 0), out = (ctx as { playbackStats?: Record<string, number>; playoutStats?: Record<string, number> } | null), stats = out?.playbackStats ?? out?.playoutStats;
    log('perf', {
      piano: this.page.piano(), secs: round(ms / 1000), drawn: this.gaps.length, still: this.still, /* pictures a second while it moved */ fps: this.gaps.length ? round(this.gaps.length * 1000 / this.gaps.reduce((a, b) => a + b, 0)) : undefined, gap: this.gaps.length ? spread(this.gaps) : undefined, late: this.late, over: Math.round(this.over), hz: Math.round(1 / p.beat), every: p.every, scale: round(p.scale, 2), take: p.take,
      cpu: n ? spread(this.work) : undefined, parts: n ? Object.fromEntries(['keys', 'figures', 'stage', 'page'].map((k, i) => [k, round(this.parts[i] / n, 2)])) : undefined, main: round(Math.max(sum, this.long.ms) / ms, 2), gpu: this.card.ms.length ? { ...spread(this.card.ms), n: this.card.ms.length } : undefined, calls: p.calls, tris: p.tris, programs: p.programs, textures: p.textures, geometries: p.geometries, w: p.w, h: p.h,
      long: this.long.n ? { n: this.long.n, ms: Math.round(this.long.ms), max: Math.round(this.long.max) } : undefined, touch: this.touches.n ? { n: this.touches.n, max: Math.round(this.touches.max) } : undefined, heap: heap && Math.round(heap / 2 ** 20), sum: this.sum ?? undefined, busy: total ? Object.fromEntries(Object.entries(this.states).map(([k, v]) => [k, round(v / total, 2)])) : undefined, battery: this.charge ? { level: this.charge.level, charging: this.charge.charging } : undefined,
      sound: ctx ? { state: ctx.state, latency: Math.round(((ctx.outputLatency ?? 0) + ctx.baseLatency) * 1000), ...(sounding && s.sound ? { load: round(s.work / s.sound, 3), worst: round(s.worst), slips: s.slips, lost: Math.round(s.lost) } : {}), ...(stats ? { gaps: stats.underrunEvents ?? stats.fallbackFramesEvents, gapMs: Math.round((stats.underrunDuration ?? 0) * 1000) || Math.round(stats.fallbackFramesDuration ?? 0) } : {}) } : undefined,
    }); this.clear();
  }
  /** How the page came up: when each thing was there, and which files took longest. */
  private loaded() {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined, files = performance.getEntriesByType('resource') as PerformanceResourceTiming[], paint = performance.getEntriesByName('first-contentful-paint')[0], cached = files.filter(f => !f.transferSize && f.decodedBodySize);
    log('load', { kind: nav?.type, ttfb: nav && Math.round(nav.responseStart), html: nav && Math.round(nav.responseEnd), dom: nav && Math.round(nav.domContentLoadedEventEnd), fcp: paint && Math.round(paint.startTime), lcp: Math.round(this.lcp) || undefined, ...Object.fromEntries(performance.getEntriesByType('mark').filter(m => m.name.startsWith('tine:')).map(m => [m.name.slice(5), Math.round(m.startTime)])), hidden: document.hidden || undefined, protocol: nav?.nextHopProtocol, files: files.length, cached: cached.length, kb: KB(files.reduce((a, f) => a + f.transferSize, 0)), slowest: [...files].sort((a, b) => b.duration - a.duration).slice(0, 6).map(f => ({ file: f.name.replace(location.origin + '/', '').split('?')[0].slice(-60), ms: Math.round(f.duration), at: Math.round(f.startTime), kb: KB(f.encodedBodySize), cached: cached.includes(f) || undefined })) });
  }
  /** What this computer is. */
  private async device() {
    type Hints = { platform: string; mobile: boolean; brands: { brand: string; version: string }[]; getHighEntropyValues: (k: string[]) => Promise<Record<string, unknown>> }; const n = navigator as Navigator & { deviceMemory?: number; userAgentData?: Hints; connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } }, gl = this.page.gl(), x = gl.getExtension('WEBGL_debug_renderer_info'), m = (s: string) => matchMedia(s).matches, c = n.connection, more = await n.userAgentData?.getHighEntropyValues(['architecture', 'model', 'platformVersion', 'fullVersionList']).catch(() => null), room = await n.storage?.estimate?.().catch(() => null);
    log('device', { ua: n.userAgent, system: more ? { platform: more.platform, version: more.platformVersion, arch: more.architecture, model: more.model || undefined } : undefined, card: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), timed: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'), cores: n.hardwareConcurrency, memory: n.deviceMemory, screen: [screen.width, screen.height], dpr: devicePixelRatio, touch: n.maxTouchPoints, coarse: m('(pointer:coarse)'), calm: m('(prefers-reduced-motion:reduce)'), dark: m('(prefers-color-scheme:dark)'), app: m('(display-mode:standalone)') || undefined, lang: n.language, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, net: c ? { type: c.effectiveType, mbit: c.downlink, rtt: c.rtt, save: c.saveData || undefined } : undefined, stored: room?.usage && Math.round(room.usage / 2 ** 20), battery: this.charge ? { level: this.charge.level, charging: this.charge.charging } : undefined, settings: this.page.settings() });
  }
}
