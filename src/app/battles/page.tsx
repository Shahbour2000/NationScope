import { ApiErrorState } from "@/components/ApiErrorState";
import { Provenance } from "@/components/Provenance";
import { getDisplay } from "@/features/entities/display.server";
import { BattlesBoard, type HistoryInfo } from "@/features/wars/BattlesBoard";
import { parseRange, windowBattles } from "@/features/wars/history";
import { getLocale, getMessages } from "@/i18n";
import { getBattleHistory, getBattles } from "@/lib/data/world";
import { battleNamesFor } from "@/lib/data/battle-names";
import { BannerIcon, PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";


export default async function BattlesPage({ searchParams }: { searchParams: Promise<{ view?: string; range?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "history" ? "history" : "live";
  const range = parseRange(sp.range);
  const m = getMessages(await getLocale());
  const nowMs = Date.now();
  let rows, meta, history: HistoryInfo | null = null;
  try {
    if (view === "history") {
      const h = await getBattleHistory();
      const w = windowBattles(h.rows, range, nowMs, h.exhausted);
      rows = w.rows;
      history = { requested: h.limit, returned: h.rows.length, covered: w.covered, oldestMs: w.oldestMs };
      meta = h.meta;
    } else {
      const r = await getBattles("active");
      rows = r.rows; meta = r.meta;
    }
  } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  // Names live in the game's Chronicle and cost one request each, so they are looked up after the
  // rows are known and never fail the page: a battle without a name simply shows none.
  const locale = await getLocale();
  const names = await battleNamesFor(rows, locale).catch(() => ({}));
  const d = await getDisplay();
  return (
    <>
      <PageBanner badge={<BannerIcon name="battle" />}
        label={m.nav.battles}
        title={m.battlesPage.title}
        desc={m.battlesPage.intro}
      />
      <BattlesBoard rows={rows} view={view} range={range} history={history} names={names} d={d} m={m.battlesPage} nowMs={nowMs} />
      <Provenance meta={meta} m={m} />
    </>
  );
}
