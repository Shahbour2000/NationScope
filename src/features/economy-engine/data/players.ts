/** Player search results: parsing and ranking. Source: GET /search?q= (player rows verified: id, username, avatarUrl, countryId, level). */
export interface PlayerHit { id: string; username: string; level: number | null; countryId: string | null; avatarUrl: string | null }

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

/**
 * Reads the `players` group of the /search body. Returns `null` when the body has no `players` array at all
 * (an unrecognised answer is an ERROR, never "no players"); an empty array is a genuine empty result.
 */
export function mapSearchPlayers(data: unknown): PlayerHit[] | null {
  const g = rec(data).players;
  if (!Array.isArray(g)) return null;
  const out: PlayerHit[] = []; const seen = new Set<string>();
  for (const x of g) {
    const r = rec(x);
    const id = typeof r.id === "string" ? r.id : null, name = typeof r.username === "string" ? r.username.trim() : "";
    if (!id || !SAFE_ID.test(id) || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, username: name, level: typeof r.level === "number" && Number.isFinite(r.level) ? r.level : null, countryId: typeof r.countryId === "string" && r.countryId ? r.countryId : null, avatarUrl: typeof r.avatarUrl === "string" && r.avatarUrl ? r.avatarUrl : null });
  }
  return out;
}

export const normalizeQuery = (q: string): string => q.normalize("NFC").replace(/\s+/g, " ").trim();
const fold = (s: string): string => s.normalize("NFC").toLocaleLowerCase();

/** Orders what the API returned: exact name, then names that start with the text, then names that contain it, then the rest. Never drops or invents a row. */
export function rankHits<T extends { username: string }>(query: string, hits: readonly T[]): T[] {
  const q = fold(normalizeQuery(query));
  const tier = (h: T): number => { const n = fold(h.username); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3; };
  return hits.map((h, i) => ({ h, i, t: tier(h) })).sort((a, b) => a.t - b.t || a.i - b.i).map((x) => x.h);
}
