import { NextResponse } from "next/server";
import { mapSearchPlayers, normalizeQuery, rankHits } from "@/features/economy-engine/data/players";
import { isApiError } from "@/lib/api/errors";
import { getConfig } from "@/lib/config/env";
import { getCountries, searchUpstream } from "@/lib/data/world";
import { mediaSrc } from "@/lib/media";

export const dynamic = "force-dynamic";
const MIN = 2, MAX = 40, LIMIT = 8;

/**
 * Player autocomplete for the Economy Engine. Uses the game's /search (cached 30 s and rate-limited by the shared API client).
 * Honest failure codes: 429 rate_limited, 504 timeout, 502 unavailable / unrecognised answer. A genuine empty result is 200 with `results: []`.
 * Whether /search matches PARTIAL names is NOT verified (the only captured response is for a full name): see docs/economy-engine/PLAYER-SEARCH.md.
 */
export async function GET(req: Request) {
  const q = normalizeQuery(new URL(req.url).searchParams.get("q") ?? "").slice(0, MAX);
  if ([...q].length < MIN) return NextResponse.json({ results: [], short: true });
  try {
    const [body, countries] = await Promise.allSettled([searchUpstream(q), getCountries()]);
    if (body.status === "rejected") throw body.reason;
    const hits = mapSearchPlayers(body.value);
    if (hits === null) return NextResponse.json({ error: "unrecognised" }, { status: 502 });
    const names = new Map<string, string>();
    if (countries.status === "fulfilled") for (const c of countries.value.countries) names.set(c.id, c.name);
    const origin = getConfig().origin;
    const results = rankHits(q, hits).slice(0, LIMIT).map((h) => ({ id: h.id, username: h.username, level: h.level, countryId: h.countryId, countryName: h.countryId ? names.get(h.countryId) ?? null : null, avatar: mediaSrc(h.avatarUrl, origin) }));
    return NextResponse.json({ results });
  } catch (e) {
    if (isApiError(e)) {
      if (e.kind === "rate_limited") return NextResponse.json({ error: "rate_limited" }, { status: 429 });
      if (e.kind === "timeout") return NextResponse.json({ error: "timeout" }, { status: 504 });
    }
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
