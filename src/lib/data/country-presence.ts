import { unstable_cache } from "next/cache";
import { endpoints } from "@/lib/api/endpoints";
import { getApiClient } from "@/lib/api/instance";
import { anyJson } from "@/lib/api/schemas";

/**
 * How many citizens of a country are online, and how many carry an active buff or debuff.
 *
 * The game exposes presence and the stimulant (the buff/debuff) only per player, but `/players?ids=` returns up to
 * 25 of them in one response. So the whole country is read in batches: citizens 100 per page, players 25 per request.
 * Egypt is 8 + 29 = 37 requests, under the API's 60/min, which is why the work runs as a background snapshot every
 * five minutes and never inside a page render.
 */
export interface CountryPresence {
  online: number;
  buffs: number;
  debuffs: number;
  /** Players whose profile came back, so a count is never presented as complete when part of it is missing. */
  known: number;
  /** Citizens the snapshot read. */
  citizens: number;
  /** When the snapshot was computed. */
  asOf: string;
}

const CITIZEN_PAGE = 100;
const PLAYER_BATCH = 25;
/** A cap, not a target: a country larger than this keeps the page honest instead of hammering the API. */
const MAX_CITIZENS = 2000;

const get = (e: { path: string; query?: Record<string, string | number | boolean | undefined> }) =>
  getApiClient().get(e.path, { schema: anyJson, query: e.query });

function rows(data: unknown, key: string): Record<string, unknown>[] {
  const list = Array.isArray(data) ? data : (data as Record<string, unknown> | null)?.[key];
  return Array.isArray(list) ? (list as Record<string, unknown>[]) : [];
}

async function citizenIds(countryId: string): Promise<string[]> {
  const ids: string[] = [];
  for (let offset = 0; offset < MAX_CITIZENS; offset += CITIZEN_PAGE) {
    const { data } = await get(endpoints.citizens(countryId, { limit: CITIZEN_PAGE, offset }));
    const page = rows(data, "citizens");
    for (const c of page) if (typeof c.id === "string") ids.push(c.id);
    const more = (data as Record<string, unknown> | null)?.hasMore === true;
    if (!more || page.length === 0) break;
  }
  return ids;
}

async function compute(countryId: string): Promise<CountryPresence> {
  const ids = await citizenIds(countryId);
  let online = 0, buffs = 0, debuffs = 0, known = 0;
  for (let i = 0; i < ids.length; i += PLAYER_BATCH) {
    const chunk = ids.slice(i, i + PLAYER_BATCH);
    const { data } = await get({ path: "/players", query: { ids: chunk.join(",") } });
    for (const p of rows(data, "players")) {
      known += 1;
      const presence = p.presence as { online?: unknown } | null | undefined;
      if (presence?.online === true) online += 1;
      const stim = p.stimulant as { percent?: unknown } | null | undefined;
      const percent = typeof stim?.percent === "number" ? stim.percent : null;
      if (percent !== null && percent > 0) buffs += 1;
      if (percent !== null && percent < 0) debuffs += 1;
    }
  }
  return { online, buffs, debuffs, known, citizens: ids.length, asOf: new Date().toISOString() };
}

const wrapped = (countryId: string) =>
  unstable_cache(() => compute(countryId), ["ns-country-presence", countryId], { revalidate: 300 })();

/** The snapshot, computed if this process has none (the refresh route's path). */
export function getCountryPresence(countryId: string): Promise<CountryPresence> {
  return process.env.NEXT_RUNTIME ? wrapped(countryId) : compute(countryId);
}

/**
 * The page's path: a cached snapshot answers at once, and a cold or expired one never holds the render.
 * A miss returns null, the page prints "—", and the client asks the refresh route for a new snapshot.
 */
export async function peekCountryPresence(countryId: string, waitMs = 1500): Promise<CountryPresence | null> {
  const work = getCountryPresence(countryId).catch(() => null);
  const timer = new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs));
  return Promise.race([work, timer]);
}
