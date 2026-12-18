/** Pure search helpers: query normalisation (Latin + Arabic) and ranking. No I/O. */
export type EntityType = "country" | "player" | "unit" | "alliance" | "party";

export interface Suggestion {
  type: EntityType;
  id: string;
  name: string;
  image: string | null;
  /** Short context line (country, level...), already display-ready. */
  sub: string | null;
  href: string;
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Case-insensitive, whitespace-collapsed, diacritic-insensitive; folds Arabic letter variants (alef forms, ya, ta marbuta) and digits. */
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // tashkeel, dagger alef, tatweel
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627") // alef variants -> alef
    .replace(/\u0649/g, "\u064A") // alef maqsura -> ya
    .replace(/\u0629/g, "\u0647") // ta marbuta -> ha
    .replace(/[\u0660-\u0669]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Latin accents
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** 100 exact, 80 prefix, 60 word-prefix, 40 substring, 0 no match. Both arguments must already be `normalize`d. */
export function matchScoreNormalized(q: string, n: string): number {
  if (!q || !n) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 80;
  if (n.split(/[\s\-_.]+/).some((w) => w.startsWith(q))) return 60;
  return n.includes(q) ? 40 : 0;
}

/** 100 exact, 80 prefix, 60 word-prefix, 40 substring, 0 no match. */
export function matchScore(query: string, name: string): number {
  return matchScoreNormalized(normalize(query), normalize(name));
}

const TYPE_ORDER: Record<EntityType, number> = { country: 0, player: 1, unit: 2, alliance: 3, party: 4 };

/**
 * Ranks suggestions. A single exact match goes first and nothing weaker than a prefix match is shown above it; all other real matches follow.
 * Ambiguous exact names (several entities share the name) are all kept, ordered by type. Duplicate type+id pairs are collapsed.
 */
export function rankSuggestions(query: string, items: readonly Suggestion[], limit = 8): Suggestion[] {
  return rankPrepared(query, prepareSuggestions(items), [], limit);
}

/**
 * A suggestion list with its normalized names and keys worked out once, so a caller that keeps a
 * long-lived index does not re-normalize every name on every request.
 */
export interface PreparedSuggestions {
  items: readonly Suggestion[];
  /** `normalize(name)` for each item, same order as `items`. */
  norms: readonly string[];
  /** `${type}:${id}` for each item, so per-request rows can be de-duplicated against the index. */
  keys: ReadonlySet<string>;
}

/** Collapses duplicate type+id pairs (first one wins) and normalizes each name once. */
export function prepareSuggestions(items: readonly Suggestion[]): PreparedSuggestions {
  const keys = new Set<string>();
  const kept: Suggestion[] = [];
  const norms: string[] = [];
  for (const s of items) {
    const k = `${s.type}:${s.id}`;
    if (keys.has(k)) continue;
    keys.add(k);
    kept.push(s);
    norms.push(normalize(s.name));
  }
  return { items: kept, norms, keys };
}

/**
 * Same ranking as `rankSuggestions`, for a caller that prepared the index once and appends
 * per-request rows (`extra`, e.g. live search results) after it. `extra` rows are dropped when the
 * index already holds the same type+id, which is what `rankSuggestions` does with a merged list.
 */
export function rankPrepared(query: string, base: PreparedSuggestions, extra: readonly Suggestion[] = [], limit = 8): Suggestion[] {
  const q = normalize(query);
  const scored: { s: Suggestion; score: number }[] = [];
  for (let i = 0; i < base.items.length; i++) {
    const score = matchScoreNormalized(q, base.norms[i] ?? "");
    if (score > 0) scored.push({ s: base.items[i]!, score });
  }
  if (extra.length > 0) {
    const seen = new Set(base.keys);
    for (const s of extra) {
      const k = `${s.type}:${s.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const score = matchScoreNormalized(q, normalize(s.name));
      if (score > 0) scored.push({ s, score });
    }
  }
  scored.sort((a, b) => b.score - a.score || TYPE_ORDER[a.s.type] - TYPE_ORDER[b.s.type] || a.s.name.length - b.s.name.length || a.s.name.localeCompare(b.s.name));
  return scored.slice(0, limit).map((x) => x.s);
}
