import { cacheWrap } from "@/lib/api/instance";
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
  en: {},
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
  try {
    const out = await cacheWrap(() => machineTranslate(value, from, locale), `mt:${from}:${locale}:${value}`, TRANSLATION_TTL_MS);
    return out ?? value;
  } catch {
    return value;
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
