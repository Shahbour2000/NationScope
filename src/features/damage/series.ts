import { getRanking } from "@/lib/data/world";

/** The damage board keeps a figure per period and an archive per day, so a series is read, never invented.
 *  Today comes from the live daily board; the rest of the week comes from the archived daily periods. */
export interface DamageSeries {
  today: number;
  week: number;
  month: number;
  days: { label: string; value: number; future: boolean; date: string }[];
}

const value = (r: { rows: { subjectId: string; value: string }[] } | null, id: string) => {
  const row = r?.rows.find((x) => x.subjectId === id);
  return row ? Number(row.value) : 0;
};

export async function damageSeries(board: string, subjectId: string, locale: string): Promise<DamageSeries | null> {
  const now = new Date();
  const dayIndex = (now.getUTCDay() + 6) % 7; // Monday is the first day of the game's week (UTC).
  const keys = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayIndex + i));
    return `d:${d.toISOString().slice(0, 10)}`;
  });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });

  const [daily, weekly, monthly, ...history] = await Promise.all([
    getRanking(board, { period: "daily", limit: 100 }).catch(() => null),
    getRanking(board, { period: "weekly", limit: 100 }).catch(() => null),
    getRanking(board, { period: "monthly", limit: 100 }).catch(() => null),
    ...keys.map((k, i) => (i === dayIndex ? Promise.resolve(null) : getRanking(board, { period: "daily", periodKey: k, limit: 100 }).catch(() => null))),
  ]);

  if (!daily) return null;
  const today = value(daily, subjectId);
  const days = keys.map((k, i) => ({
    label: weekday.format(new Date(`${k.slice(2)}T12:00:00Z`)),
    date: k.slice(2),
    value: i === dayIndex ? today : i > dayIndex ? 0 : value(history[i] ?? null, subjectId),
    future: i > dayIndex,
  }));
  return { today, week: value(weekly, subjectId), month: value(monthly, subjectId), days };
}
