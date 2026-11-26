import { normalizeQuery } from "../data/players";

export interface Hit { id: string; username: string; level: number | null; countryId: string | null; countryName: string | null; avatar: string | null }
export type FetchResult = { ok: true; items: Hit[] } | { ok: false; kind: "rate_limited" | "timeout" | "error"; retryAfterMs?: number };
export type SearchStatus = "idle" | "short" | "loading" | "results" | "empty" | "rate_limited" | "timeout" | "error";
export interface SearchState { status: SearchStatus; query: string; items: Hit[] }

export interface SearcherOptions {
  fetchPlayers: (q: string, signal: AbortSignal) => Promise<FetchResult>;
  onState: (s: SearchState) => void;
  minLength?: number; debounceMs?: number; ttlMs?: number; rateLimitBackoffMs?: number;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown; clearTimer?: (t: unknown) => void;
}
export const MIN_QUERY_LENGTH = 2;
export const DEBOUNCE_MS = 300;

/**
 * Framework-free search controller:
 *  - searches only from `minLength` characters, after `debounceMs` of silence
 *  - cancels the previous request when the text changes, and ignores any answer that is not for the latest text
 *  - identical queries inside `ttlMs` come from memory (genuine empty answers too); failures are never cached
 *  - after a rate limit it makes no new request until the back-off has passed
 *  - a rate limit, timeout or network error is shown as such, never as "no players"
 */
export function createPlayerSearch(o: SearcherOptions) {
  const min = o.minLength ?? MIN_QUERY_LENGTH, wait = o.debounceMs ?? DEBOUNCE_MS, ttl = o.ttlMs ?? 30_000, backoff = o.rateLimitBackoffMs ?? 5_000;
  const now = o.now ?? Date.now, setT = o.setTimer ?? ((f, ms) => setTimeout(f, ms)), clearT = o.clearTimer ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
  const cache = new Map<string, { at: number; items: Hit[] }>();
  let timer: unknown = null, ctl: AbortController | null = null, seq = 0, blockedUntil = 0, latest = "", inflightKey: string | null = null, disposed = false;
  const emit = (s: SearchState) => { if (!disposed) o.onState(s); };
  const key = (q: string) => q.toLocaleLowerCase();
  const cancel = () => { if (timer !== null) { clearT(timer); timer = null; } if (ctl) { ctl.abort(); ctl = null; } inflightKey = null; };

  async function run(q: string) {
    timer = null;
    const k = key(q), hit = cache.get(k);
    if (hit && now() - hit.at < ttl) return emit({ status: hit.items.length ? "results" : "empty", query: q, items: hit.items });
    if (now() < blockedUntil) return emit({ status: "rate_limited", query: q, items: [] });
    if (inflightKey === k) return;
    if (ctl) ctl.abort();
    ctl = new AbortController(); inflightKey = k; const mine = ++seq;
    emit({ status: "loading", query: q, items: [] });
    let r: FetchResult;
    try { r = await o.fetchPlayers(q, ctl.signal); } catch (e) { if (mine !== seq) return; inflightKey = null; return emit({ status: (e as { name?: string })?.name === "AbortError" ? "idle" : "error", query: q, items: [] }); }
    if (mine !== seq || disposed) return; // an older answer must never overwrite a newer one
    inflightKey = null;
    if (r.ok) { cache.set(k, { at: now(), items: r.items }); return emit({ status: r.items.length ? "results" : "empty", query: q, items: r.items }); }
    if (r.kind === "rate_limited") blockedUntil = now() + (r.retryAfterMs ?? backoff);
    emit({ status: r.kind, query: q, items: [] });
  }

  return {
    input(raw: string) {
      const q = normalizeQuery(raw); latest = q; cancel(); seq++;
      if (q.length === 0) return emit({ status: "idle", query: q, items: [] });
      if ([...q].length < min) return emit({ status: "short", query: q, items: [] });
      const k = key(q), hit = cache.get(k);
      if (hit && now() - hit.at < ttl) return emit({ status: hit.items.length ? "results" : "empty", query: q, items: hit.items });
      emit({ status: "loading", query: q, items: [] });
      timer = setT(() => { void run(q); }, wait);
    },
    /** Try again now (after an error or once a rate limit has passed). */
    retry() { if (latest.length >= min) { cancel(); seq++; cache.delete(key(latest)); void run(latest); } },
    dispose() { disposed = true; cancel(); },
    /** Blocked until (ms epoch) after a rate limit, or 0. */
    get blockedUntil() { return blockedUntil; },
  };
}
