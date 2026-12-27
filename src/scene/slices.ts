/** A piano takes a moment to build. Its builder stops here and there (`yield`), so that the one on the page can go on playing meanwhile. This runs it in one go. */
export function whole<T>(g: Generator<void, T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** And this gives way between the pieces whenever `ms` have passed. `rest` waits for the page to have time again. */
export async function pieces<T>(g: Generator<void, T>, ms: () => number, rest: () => Promise<void>): Promise<T> { for (let t = performance.now(); ;) { const r = g.next(); if (r.done) return r.value; if (performance.now() - t > ms()) { await rest(); t = performance.now(); } } }
