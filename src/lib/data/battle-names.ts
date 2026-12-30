import { getBattleName, getBattleNames, MAX_NAME_LOOKUPS } from "@/lib/api/chronicle";

/**
 * Battle names for a list of battles. Only finished battles can carry one (the winning country names
 * the battle after it ends), so active battles are skipped rather than spending a request each.
 */
export async function battleNamesFor(rows: { id: string; status?: string | null }[]): Promise<Record<string, string>> {
  const ids = rows.filter((r) => r.status === "finished").map((r) => r.id);
  return getBattleNames(ids);
}

export async function battleNameFor(id: string): Promise<string | null> {
  return getBattleName(id);
}

export { MAX_NAME_LOOKUPS };
