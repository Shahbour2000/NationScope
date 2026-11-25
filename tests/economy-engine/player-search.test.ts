import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ApiError } from "@/lib/api/errors";
import { mapSearchPlayers, normalizeQuery, rankHits } from "@/features/economy-engine/data/players";
import { createPlayerSearch, type FetchResult, type Hit, type SearchState } from "@/features/economy-engine/ui/playerSearch";
import { loadEngineContext, type Get } from "@/features/economy-engine/data/context";

const fx = (n: string) => JSON.parse(readFileSync(`tests/fixtures/real/${n}.json`, "utf8"));
const hit = (id: string, username: string, extra: Partial<Hit> = {}): Hit => ({ id, username, level: 10, countryId: "eg", countryName: "Egypt", avatar: null, ...extra });

describe("search result parsing (real /search sample)", () => {
  it("reads the verified player row shape", () => { expect(mapSearchPlayers(fx("search"))).toEqual([{ id: "usr_r9s8exrd8arivqrq", username: "AbuDujana", level: 20, countryId: "eg", avatarUrl: "/media/8d126155650a12155d333ec5.gif" }]); });
  it("an empty players array is a genuine empty result; a body without players is NOT (null = error)", () => { expect(mapSearchPlayers({ players: [] })).toEqual([]); expect(mapSearchPlayers({})).toBeNull(); expect(mapSearchPlayers(null)).toBeNull(); expect(mapSearchPlayers({ players: "x" })).toBeNull(); });
  it("skips rows without an id or name, unsafe ids and duplicates", () => {
    expect(mapSearchPlayers({ players: [{ id: "a", username: "A" }, { id: "a", username: "A2" }, { id: "b/../c", username: "B" }, { id: "c" }, { username: "D" }, { id: "e", username: "  " }, { id: "f", username: "F", level: "9" }] })!.map((p) => [p.id, p.level])).toEqual([["a", null], ["f", null]]);
  });
  it("normalises whitespace and unicode", () => { expect(normalizeQuery("  Abu   Dujana ")).toBe("Abu Dujana"); expect(normalizeQuery("e\u0301")).toBe("\u00e9"); });
});

describe("ranking what the API returned", () => {
  const rows = [{ username: "xxabuxx" }, { username: "Abu" }, { username: "abuDujana" }, { username: "Zed" }, { username: "ABU" }];
  it("exact, then prefix, then contains, then the rest; stable; nothing dropped", () => {
    const r = rankHits("abu", rows).map((x) => x.username); expect(r).toEqual(["Abu", "ABU", "abuDujana", "xxabuxx", "Zed"]); expect(r).toHaveLength(rows.length);
  });
  it("works for Arabic names", () => { expect(rankHits("أبو", [{ username: "س أبو" }, { username: "أبو دجانة" }, { username: "أبو" }]).map((x) => x.username)).toEqual(["أبو", "أبو دجانة", "س أبو"]); });
});

/** Manual clock so debounce and expiry are deterministic. */
function clock() {
  let t = 1000; let id = 0; const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => t, setTimer: (fn: () => void, ms: number) => { id++; timers.set(id, { at: t + ms, fn }); return id; }, clearTimer: (h: unknown) => { timers.delete(h as number); },
    advance: async (ms: number) => { const end = t + ms; for (;;) { const due = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; t = due[1].at; timers.delete(due[0]); due[1].fn(); await Promise.resolve(); } t = end; await Promise.resolve(); await Promise.resolve(); },
  };
}
function harness(fetchPlayers: (q: string, s: AbortSignal) => Promise<FetchResult>, extra: { rateLimitBackoffMs?: number } = {}) {
  const c = clock(); const states: SearchState[] = [];
  const s = createPlayerSearch({ fetchPlayers, onState: (x) => states.push(x), now: c.now, setTimer: c.setTimer, clearTimer: c.clearTimer, ...extra });
  return { c, s, states, last: () => states[states.length - 1]! };
}
const ok = (...items: Hit[]): FetchResult => ({ ok: true, items });

describe("autocomplete controller", () => {
  it("does not search below the minimum length", async () => {
    const f = vi.fn(async () => ok()); const h = harness(f); h.s.input("a"); await h.c.advance(1000);
    expect(f).not.toHaveBeenCalled(); expect(h.last().status).toBe("short"); h.s.input(""); expect(h.last().status).toBe("idle");
  });
  it("debounces: fast typing makes ONE request for the final text", async () => {
    const f = vi.fn(async (q: string) => ok(hit("1", q))); const h = harness(f);
    for (const t of ["ab", "abu", "abud", "abudu"]) { h.s.input(t); await h.c.advance(100); }
    expect(f).not.toHaveBeenCalled(); await h.c.advance(400); expect(f).toHaveBeenCalledTimes(1); expect(f.mock.calls[0]![0]).toBe("abudu");
    expect(h.last()).toMatchObject({ status: "results", query: "abudu" });
  });
  it("shows loading first, then several matching players", async () => {
    const h = harness(async () => ok(hit("1", "Abu"), hit("2", "Abu2"), hit("3", "AbuDujana")));
    h.s.input("abu"); expect(h.last().status).toBe("loading"); await h.c.advance(400);
    expect(h.last().status).toBe("results"); expect(h.last().items.map((x) => x.id)).toEqual(["1", "2", "3"]);
  });
  it("a full exact name that leaves one player shows that single player", async () => {
    const h = harness(async () => ok(hit("9", "AbuDujana", { level: 20 }))); h.s.input("AbuDujana"); await h.c.advance(400);
    expect(h.last().items).toHaveLength(1); expect(h.last().items[0]!.username).toBe("AbuDujana");
  });
  it("no matches is 'empty'", async () => { const h = harness(async () => ok()); h.s.input("zzzz"); await h.c.advance(400); expect(h.last().status).toBe("empty"); });
  it("rate limit, timeout and errors are NEVER shown as empty", async () => {
    for (const kind of ["rate_limited", "timeout", "error"] as const) { const h = harness(async () => ({ ok: false, kind })); h.s.input("abc"); await h.c.advance(400); expect(h.last().status).toBe(kind); expect(h.last().status).not.toBe("empty"); }
    const thrown = harness(async () => { throw new Error("network down"); }); thrown.s.input("abc"); await thrown.c.advance(400); expect(thrown.last().status).toBe("error");
  });
  it("after a rate limit it makes no new request until the back-off has passed", async () => {
    let n = 0; const f = vi.fn(async (): Promise<FetchResult> => (n++ === 0 ? { ok: false, kind: "rate_limited", retryAfterMs: 5000 } : ok(hit("1", "Abc"))));
    const h = harness(f); h.s.input("abc"); await h.c.advance(400); expect(h.last().status).toBe("rate_limited");
    h.s.input("abcd"); await h.c.advance(400); expect(f).toHaveBeenCalledTimes(1); expect(h.last().status).toBe("rate_limited");
    await h.c.advance(5000); h.s.input("abcde"); await h.c.advance(400); expect(f).toHaveBeenCalledTimes(2); expect(h.last().status).toBe("results");
  });
  it("outdated answers cannot overwrite newer ones, and the old request is aborted", async () => {
    const resolvers: Record<string, (r: FetchResult) => void> = {}; const signals: Record<string, AbortSignal> = {};
    const h = harness((q, sig) => new Promise<FetchResult>((res) => { resolvers[q] = res; signals[q] = sig; }));
    h.s.input("abc"); await h.c.advance(400); h.s.input("abcd"); await h.c.advance(400);
    expect(signals.abc!.aborted).toBe(true); expect(signals.abcd!.aborted).toBe(false);
    resolvers.abcd!(ok(hit("2", "New"))); await h.c.advance(1); resolvers.abc!(ok(hit("1", "Old"))); await h.c.advance(1);
    expect(h.last()).toMatchObject({ status: "results", query: "abcd" }); expect(h.last().items[0]!.username).toBe("New"); expect(h.states.some((s) => s.items[0]?.username === "Old")).toBe(false);
  });
  it("typing something short again cancels a pending request", async () => {
    const f = vi.fn(async () => ok(hit("1", "X"))); const h = harness(f); h.s.input("abc"); h.s.input("a"); await h.c.advance(1000); expect(f).not.toHaveBeenCalled(); expect(h.last().status).toBe("short");
  });
  it("identical queries come from memory (also true empties); failures are not cached", async () => {
    const f = vi.fn(async (): Promise<FetchResult> => ok()); const h = harness(f);
    h.s.input("abc"); await h.c.advance(400); h.s.input("ab"); h.s.input("ABC"); await h.c.advance(400); expect(f).toHaveBeenCalledTimes(1); expect(h.last().status).toBe("empty");
    let calls = 0; const g = vi.fn(async (): Promise<FetchResult> => (calls++ === 0 ? { ok: false, kind: "error" } : ok(hit("1", "Z")))); const h2 = harness(g);
    h2.s.input("zzz"); await h2.c.advance(400); expect(h2.last().status).toBe("error"); h2.s.retry(); await h2.c.advance(1); expect(g).toHaveBeenCalledTimes(2); expect(h2.last().status).toBe("results");
  });
  it("the cache expires", async () => {
    const f = vi.fn(async (): Promise<FetchResult> => ok(hit("1", "A"))); const h = harness(f); h.s.input("abc"); await h.c.advance(400); await h.c.advance(31_000); h.s.input("abd"); h.s.input("abc"); await h.c.advance(400); expect(f).toHaveBeenCalledTimes(2);
  });
  it("Arabic names and extra spaces are searched as typed (normalised)", async () => {
    const seen: string[] = []; const h = harness(async (q) => { seen.push(q); return ok(); }); h.s.input("  أبو   دجانة "); await h.c.advance(400); expect(seen).toEqual(["أبو دجانة"]);
  });
  it("dispose stops all output", async () => { const f = vi.fn(async (): Promise<FetchResult> => ok(hit("1", "A"))); const h = harness(f); h.s.input("abc"); const n = h.states.length; h.s.dispose(); await h.c.advance(1000); expect(h.states.length).toBe(n); expect(f).not.toHaveBeenCalled(); });
});

describe("/api/economy/players route", () => {
  const load = async (search: () => Promise<unknown>, countries: () => Promise<unknown> = async () => ({ countries: [{ id: "eg", name: "Egypt" }] })) => {
    vi.resetModules();
    vi.doMock("@/lib/data/world", () => ({ searchUpstream: search, getCountries: countries }));
    vi.doMock("@/lib/config/env", () => ({ getConfig: () => ({ origin: "https://game.example" }) }));
    return (await import("@/app/api/economy/players/route")).GET;
  };
  const call = async (GET: (r: Request) => Promise<Response>, q: string) => { const r = await GET(new Request(`http://x/api/economy/players?q=${encodeURIComponent(q)}`)); return { status: r.status, body: await r.json() as Record<string, unknown> }; };
  it("returns ranked players with country names and avatars; selection needs only the id", async () => {
    const GET = await load(async () => fx("search")); const r = await call(GET, "AbuDujana");
    expect(r.status).toBe(200); const first = (r.body.results as Record<string, unknown>[])[0]!; expect(first).toMatchObject({ id: "usr_r9s8exrd8arivqrq", username: "AbuDujana", level: 20, countryName: "Egypt" }); expect(String(first.avatar)).toContain("game.example");
  });
  it("short queries make no upstream request", async () => { const s = vi.fn(); const GET = await load(s as never); const r = await call(GET, "a"); expect(s).not.toHaveBeenCalled(); expect(r.body).toEqual({ results: [], short: true }); });
  it("a genuine empty result is 200 with no rows", async () => { const r = await call(await load(async () => ({ players: [] })), "zzzz"); expect(r).toEqual({ status: 200, body: { results: [] } }); });
  it("429 / timeout / other failures keep their meaning", async () => {
    expect((await call(await load(async () => { throw new ApiError("rate_limited", "x", { local: true }); }), "abc")).status).toBe(429);
    expect((await call(await load(async () => { throw new ApiError("timeout", "x"); }), "abc")).status).toBe(504);
    expect((await call(await load(async () => { throw new ApiError("network", "x"); }), "abc")).status).toBe(502);
    expect((await call(await load(async () => { throw new Error("boom"); }), "abc")).status).toBe(502);
  });
  it("an unrecognised answer is an error, not 'no players'", async () => { const r = await call(await load(async () => ({ nothing: true })), "abc"); expect(r.status).toBe(502); expect(r.body.error).toBe("unrecognised"); });
  it("a failing country list only removes the country name", async () => {
    const r = await call(await load(async () => fx("search"), async () => { throw new Error("x"); }), "abudujana"); expect(r.status).toBe(200); expect(((r.body.results as Record<string, unknown>[])[0]!).countryName).toBeNull();
  });
  it("limits to 8 results", async () => { const many = { players: Array.from({ length: 20 }, (_, k) => ({ id: `u${k}`, username: `abc${k}` })) }; expect(((await call(await load(async () => many), "abc")).body.results as unknown[]).length).toBe(8); });
});

describe("loading a selected player", () => {
  const meta = { source: "live" as const, fetchedAt: "2026-11-18T00:00:00Z" };
  it("uses the player id directly: no by-name request, then the usual discovery chain", async () => {
    const calls: string[] = [];
    const profile = { id: "usr_a", username: "Alice", countryId: "eg", regionId: "r1", level: 20, skills: fx("player-skills").skills };
    const get: Get = async (e) => { calls.push(e.path); if (e.path === "/players/usr_a") return { data: profile, meta }; if (e.path === "/players/usr_a/companies") return { data: { companies: [] }, meta }; if (e.path === "/market") return { data: fx("market"), meta }; if (e.path === "/jobs") return { data: fx("jobs"), meta }; if (e.path === "/market/trades") return { data: fx("market-trades"), meta }; if (e.path.startsWith("/regions/")) return { data: { countryId: "eg" }, meta }; if (e.path.startsWith("/countries/")) return { data: fx("country-eg"), meta }; throw new ApiError("http", "x", { status: 404 }); };
    const ctx = await loadEngineContext({ playerId: "usr_a", get });
    expect(calls.some((c) => c.includes("by-name"))).toBe(false); expect(calls).toContain("/players/usr_a"); expect(calls).toContain("/players/usr_a/companies");
    expect(ctx.player?.state).toBe("ok"); expect(ctx.companies).toMatchObject({ state: "ok", value: [] }); expect(ctx.taxes?.state).toBe("ok");
  });
  it("a selected id that the API reports as 404 is 'missing'; a 429 is not", async () => {
    const mk = (err: ApiError): Get => async (e) => { if (e.path.startsWith("/players/")) throw err; return { data: e.path === "/market" ? fx("market") : e.path === "/jobs" ? fx("jobs") : [], meta }; };
    expect((await loadEngineContext({ playerId: "usr_x", get: mk(new ApiError("http", "x", { status: 404 })) })).player).toEqual({ state: "missing", reason: "404" });
    expect((await loadEngineContext({ playerId: "usr_x", get: mk(new ApiError("rate_limited", "x")) })).player?.state).toBe("rate_limited");
  });
});
