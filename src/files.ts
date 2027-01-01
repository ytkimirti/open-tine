// Where the page's files are. tools/build.ts lists in the page what is in each of them, as a short code that ends up in the address: a file is fetched again only once it has changed.
let list: Record<string, string> | null = null;
const read = (): Record<string, string> => { try { return JSON.parse(document.getElementById('files')!.textContent!) as Record<string, string>; } catch { return {}; } };
/** The song a file belongs to. All of a song's files share one code. */
export const songOf = (path: string) => /^(?:takes|sounds)\/([^./]+)\./.exec(path)?.[1];
export const fileAt = (path: string) => { list ??= read(); const v = list[path] ?? list[songOf(path) ?? '']; return v ? `${path}?v=${v}` : path; };
/** A whole file that someone cannot come without. A line that breaks off is tried again, for about ten seconds: he would be missing for as long as the page is open. */
export async function sent(path: string): Promise<ArrayBuffer> {
  for (let n = 0; ; n++) { let never = false; try { const r = await fetch(fileAt(path), { priority: 'low' }), fits = r.ok && !(r.headers.get('content-type') ?? '').includes('html'); if (fits) return await r.arrayBuffer(); never = r.status < 500; } catch { /* the line broke off */ } if (never || n > 2) throw new Error(path); await new Promise(r => setTimeout(r, 500 * 4 ** n)); }
}
/** The same for a list of words and numbers. */ export const told = async <T>(path: string) => JSON.parse(new TextDecoder().decode(await sent(path))) as T;
/** Whether the site has this file. Without a list (in a test) nothing is known to be there. */
export const has = (path: string) => { list ??= read(); return path in list; };
