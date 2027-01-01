// Where the page's files are. tools/build.ts lists in the page what is in each of them, as a short code that ends up in the address: a file is fetched again only once it has changed.
let list: Record<string, string> | null = null;
const read = (): Record<string, string> => { try { return JSON.parse(document.getElementById('files')!.textContent!) as Record<string, string>; } catch { return {}; } };
/** The song a file belongs to. All of a song's files share one code. */
export const songOf = (path: string) => /^(?:takes|sounds)\/([^./]+)\./.exec(path)?.[1];
export const fileAt = (path: string) => { list ??= read(); const v = list[path] ?? list[songOf(path) ?? '']; return v ? `${path}?v=${v}` : path; };
/** Whether the site has this file. Without a list (in a test) nothing is known to be there. */
export const has = (path: string) => { list ??= read(); return path in list; };
