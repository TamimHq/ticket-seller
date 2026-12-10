/** Pictures and films for each coach. Empty entries fall back to a camera move on the still. */
const base = new URL(import.meta.env.VITE_MEDIA_BASE ?? 'media/', document.baseURI).href;
export interface Media { out: string; in: string; map: string; mapU?: string; view: string; viewBerth?: string; idle?: string; board?: string; ride?: string; rideBerth?: string; leave?: string }
import list from './media.json';
export const media = Object.fromEntries(Object.entries(list as Record<string, Record<string, string>>).map(([c, m]) => [c, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, base + v]))])) as unknown as Record<string, Media>;
