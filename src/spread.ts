export const round = (x: number, d = 1) => +x.toFixed(d);
/** The value below which this share of them lies. */
export const at = (sorted: number[], share: number) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0;
/** What is usual, what the slowest few of them take, and the worst. */
export const spread = (all: number[]) => { const s = [...all].sort((a, b) => a - b); return { p50: round(at(s, 0.5)), p95: round(at(s, 0.95)), p99: round(at(s, 0.99)), max: round(s[s.length - 1] ?? 0) }; };
