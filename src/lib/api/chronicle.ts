import { z } from "zod";
import { getConfig } from "@/lib/config/env";
import { cacheWrap, getChronicleClient } from "./instance";

/**
 * Battle names come from the game's Chronicle, not from the documented `/api/v1` surface:
 * `/api/v1/battles` and `/api/v1/battles/{id}` return no name field at all. The game client reads the
 * Chronicle over tRPC on the same host, and this module reads the same read-only endpoint.
 *
 * Two facts shape the code here:
 * - A battle is named by the winning country after it ends, so only finished battles can carry a
 *   name, and most battles never get one. A missing name is normal data, not an error.
 * - The game's tRPC batch endpoint answers only the first call of a batch, so one battle costs one
 *   request. Lookups are therefore capped per page and cached like every other upstream read, and a
 *   failure never breaks a page: a name is decoration.
 */

const BATTLE_NAME_PATH = "/trpc/chronicle.battleName";
/** Cap per page render, so a long battle list cannot eat the shared upstream request budget. */
export const MAX_NAME_LOOKUPS = 30;
const CONCURRENCY = 4;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

const responseSchema = z.array(
  z
    .object({
      result: z
        .object({
          data: z
            .object({ json: z.object({ name: z.string().nullish() }).passthrough().nullish() })
            .passthrough(),
        })
        .passthrough()
        .nullish(),
      error: z.unknown().nullish(),
    })
    .passthrough(),
);

/** The name out of one tRPC batch envelope: `[{result:{data:{json:{name}}}}]`, or null for an unknown battle. */
export function parseBattleName(payload: unknown): string | null {
  const parsed = responseSchema.safeParse(payload);
  if (!parsed.success) return null;
  const name = parsed.data[0]?.result?.data?.json?.name;
  return typeof name === "string" && name.trim() !== "" ? name.trim() : null;
}

function nameTtlMs(): number {
  try {
    return getConfig().cacheTtlMs;
  } catch {
    return 300_000;
  }
}

async function fetchBattleName(battleId: string): Promise<string | null> {
  const input = JSON.stringify({ "0": { json: { battleId } } });
  const { data } = await getChronicleClient().get(BATTLE_NAME_PATH, {
    schema: z.unknown(),
    query: { batch: "1", input },
  });
  return parseBattleName(data);
}

/** One cached lookup per battle, in Next's data cache like every other upstream read. */
function cachedBattleName(battleId: string): Promise<string | null> {
  return cacheWrap(() => fetchBattleName(battleId), `battleName:${battleId}`, nameTtlMs());
}

export async function getBattleName(battleId: string): Promise<string | null> {
  if (!ID.test(battleId)) return null;
  try {
    return await cachedBattleName(battleId);
  } catch {
    return null;
  }
}

/** Names for up to MAX_NAME_LOOKUPS battles, at most CONCURRENCY at a time. Battles without a name are left out. */
export async function getBattleNames(battleIds: string[]): Promise<Record<string, string>> {
  const ids = [...new Set(battleIds.filter((id) => ID.test(id)))].slice(0, MAX_NAME_LOOKUPS);
  const names: Record<string, string> = {};
  const queue = [...ids];
  const worker = async (): Promise<void> => {
    for (;;) {
      const id = queue.shift();
      if (id === undefined) return;
      const name = await getBattleName(id);
      if (name) names[id] = name;
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));
  return names;
}
