import { getBattleName, getBattleNames, MAX_NAME_LOOKUPS } from "@/lib/api/chronicle";
import type { Locale } from "@/i18n/messages";
import { localizeGameText, localizeGameTexts } from "@/lib/i18n/translate";

/**
 * Battle names for a list of battles, in the page's language. Only finished battles can carry a name (the winning
 * country names the battle after it ends), so active battles are skipped rather than spending a request each.
 * A name written in the other language is translated; one already in the page's language is left as it is.
 */
export async function battleNamesFor(rows: { id: string; status?: string | null }[], locale: Locale): Promise<Record<string, string>> {
  const ids = rows.filter((r) => r.status === "finished").map((r) => r.id);
  const raw = await getBattleNames(ids);
  const names = Object.values(raw);
  if (names.length === 0) return {};
  const translated = await localizeGameTexts(names, locale);
  return Object.fromEntries(Object.entries(raw).map(([id, name]) => [id, translated[name] ?? name]));
}

/** One battle's name: the localized name for display, plus the game's own words so a translation is never a dead end. */
export async function battleNameFor(id: string, locale: Locale): Promise<{ name: string | null; original: string | null }> {
  const original = await getBattleName(id);
  if (!original) return { name: null, original: null };
  return { name: await localizeGameText(original, locale), original };
}

export { MAX_NAME_LOOKUPS };
