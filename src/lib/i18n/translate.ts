import { cacheWrap } from "@/lib/api/instance";
import placeNames from "./place-names.json";
import type { Locale } from "@/i18n/messages";

/**
 * The game's player-written text — battle names, and anything else a player types into the game — arrives in
 * whatever language its author used. The site's own words are translated by hand (i18n/messages.ts and
 * api-glossary.ts); this module covers the text nobody wrote for us.
 *
 * How it works:
 * - The script tells us the language: Arabic letters mean Arabic, Latin letters mean English. A name already in the
 *   page's language is returned untouched, so nothing is ever "translated" into the language it is already in.
 * - Otherwise the text goes to a machine translator and the result is cached in Next's data cache, keyed by the exact
 *   text and both languages, so a name is translated once and then served from cache.
 * - OVERRIDES holds the cases where the machine reads it wrong (a player's joke name, a proper noun). It is a plain
 *   data map: fixing a name needs no code change.
 * - Any failure — offline, rate limited, a bad payload — returns the original text. A page never breaks or shows a
 *   blank because a translation was unavailable.
 *
 * Only descriptive text goes through here. Player, unit, party, country and region names are identities, not prose,
 * and stay exactly as the game spells them.
 */

const ARABIC = /[\u0600-\u06FF]/;
const LATIN = /[A-Za-z]/;

/**
 * The game's own place names, from its map data (735 regions and their main cities): Arabic spelling -> the name the
 * game uses in English. A place inside a battle name keeps the game's name instead of being translated word by word,
 * so «رايات المدينة» reads "Al Madinah banners" and not "City banners". Longest Arabic spelling first, so the full
 * name wins over a short form of it.
 */
const PLACE_PAIRS = placeNames.pairs as [string, string][];

/** True when the match is a whole word in Arabic text, not part of a longer word. */
function wholeArabicWord(text: string, at: number, length: number): boolean {
  const before = text[at - 1] ?? " ";
  const after = text[at + length] ?? " ";
  return !ARABIC.test(before) && !ARABIC.test(after);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Puts the game's English place names into Arabic text, so the translator has nothing to guess at. */
function placesToEnglish(text: string): string {
  let out = text;
  for (const [ar, en] of PLACE_PAIRS) {
    let at = out.indexOf(ar);
    while (at >= 0) {
      if (wholeArabicWord(out, at, ar.length)) out = `${out.slice(0, at)}${en}${out.slice(at + ar.length)}`;
      at = out.indexOf(ar, at + ar.length);
    }
  }
  return out;
}

/** The mirror image: English place names become their Arabic spelling before an English name is put into Arabic. */
function placesToArabic(text: string): string {
  let out = text;
  for (const [ar, en] of PLACE_PAIRS) {
    const pattern = new RegExp(`\\b${escapeRegExp(en)}\\b`, "gi");
    out = out.replace(pattern, ar);
  }
  return out;
}

/** Longest text this will translate; longer text (a newspaper article) is left as written. */
const MAX_CHARS = 300;
const TIMEOUT_MS = 5000;

/** Which language a piece of text is written in, from its script. null when it carries no letters (digits, emoji). */
export function scriptLang(text: string): Locale | null {
  if (ARABIC.test(text)) return "ar";
  if (LATIN.test(text)) return "en";
  return null;
}

/**
 * Names where the machine translator reads wrong. Keyed by the target language, then the exact source text.
 * A value equal to the key means "leave it alone" (a player's name or a joke that should not be translated).
 */
const OVERRIDES: Record<Locale, Record<string, string>> = {
  en: {
    // With the place name already in English the translator read «سور» as "vultures"; the phrase is a wall.
    "سور الهندوكوش": "Wall of the Hindu Kush",
  },
  ar: {
    // "Vote Maddox" is a player's campaign joke, not a phrase: translating it produced "التصويت لمادوكس".
    "Vote Maddox": "Vote Maddox",
  },
};

/** Names change rarely and a translation never goes stale; a day of cache keeps upstream traffic tiny. */
const TRANSLATION_TTL_MS = 86_400_000;

/** Google's public translate endpoint, the one its own web widget calls. No key, no account. */
async function machineTranslate(text: string, from: Locale, to: Locale): Promise<string | null> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) return null;
  const payload: unknown = await res.json();
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) return null;
  const translated = (payload[0] as unknown[])
    .map((segment) => (Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : ""))
    .join("")
    .trim();
  return translated === "" ? null : translated;
}

/**
 * A piece of game text in the page's language: the override if one exists, the machine translation when the script
 * differs, and the original text in every other case (including every failure).
 */
export async function localizeGameText(text: string | null | undefined, locale: Locale): Promise<string | null> {
  const value = text?.trim();
  if (!value) return value ?? null;
  const from = scriptLang(value);
  if (from === null || from === locale) return value;
  const override = OVERRIDES[locale]?.[value];
  if (override !== undefined) return override;
  if (value.length > MAX_CHARS) return value;
  // Place names first: the game's own English name for a place is the answer, never a literal translation of it.
  const prepared = from === "ar" ? placesToEnglish(value) : placesToArabic(value);
  const preparedLang = scriptLang(prepared) ?? from;
  if (preparedLang === locale) return prepared;
  try {
    const out = await cacheWrap(
      () => machineTranslate(prepared, preparedLang, locale),
      `mt:${from}:${locale}:${value}`,
      TRANSLATION_TTL_MS,
    );
    return out ?? prepared;
  } catch {
    return prepared;
  }
}

/** The same, for a list of texts: one cache entry each, a few at a time so a page never opens a burst of requests. */
export async function localizeGameTexts(texts: string[], locale: Locale, concurrency = 4): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const queue = [...new Set(texts)];
  const worker = async (): Promise<void> => {
    for (;;) {
      const text = queue.shift();
      if (text === undefined) return;
      const localized = await localizeGameText(text, locale);
      if (localized) out[text] = localized;
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  return out;
}
