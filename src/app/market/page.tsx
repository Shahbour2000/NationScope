import Link from "next/link";
import { ApiErrorState } from "@/components/ApiErrorState";
import { PageHero } from "@/components/PageHero";
import { Provenance } from "@/components/Provenance";
import { BarList } from "@/features/charts/charts";
import { marketInsights, marketView, type MarketView } from "@/features/economy/analytics";
import { ItemChip, Source } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { MarketTable } from "@/features/market/MarketTable";
import { Movers, Opportunities, PriceTrend } from "@/features/market/MarketIntel";
import { depositIndex, itemIntel, movers24, opportunity, type ItemIntel, type RegionDeposit } from "@/features/market/intel";
import { getLocale, getMessages } from "@/i18n";
import { getMarket } from "@/lib/data/economy";
import { getItemHistoryLong } from "@/lib/data/market-item";
import { getRegionsMap } from "@/lib/data/world";

export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const m = getMessages(await getLocale());
  const e = m.economyPage, u = m.pagesUi;
  let res;
  try { res = await getMarket(); } catch (err) { return <ApiErrorState error={err} retryLabel={m.common.retry} />; }
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const pct = (bps: number) => `${new Intl.NumberFormat(d.nl, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(bps / 100)}%`;
  const view = marketView(res.rows);
  const ins = marketInsights(view);
  /** A history sweep is one cached request per good, so it covers the most traded goods only. */
  const sweep = [...view].filter((v) => v.last !== null).sort((a, b) => b.askQty + b.bidQty - (a.askQty + a.bidQty)).slice(0, 12);
  const histories: ItemIntel[] = await Promise.all(sweep.map(async (v) => {
    try { const { history } = await getItemHistoryLong(v.itemCode); return itemIntel(v.itemCode, history); } catch { return itemIntel(v.itemCode, null); }
  }));
  let regions: Awaited<ReturnType<typeof getRegionsMap>>["regions"] = [];
  try { regions = (await getRegionsMap()).regions; } catch { regions = []; }
  const deposits = depositIndex(regions as RegionDeposit[]);
  const prices = new Map<string, bigint>();
  for (const v of view) { const p = v.ask ?? v.last; if (p !== null) prices.set(v.itemCode, p); }
  const opps = view
    .map((v) => opportunity(v.itemCode, v.ask ?? v.last, deposits, prices))
    .filter((o) => o.kind !== "unmodelled")
    .sort((a, b) => (b.marginPct ?? -1e6) - (a.marginPct ?? -1e6))
    .slice(0, 10);
  const moves = movers24(histories, Date.now());
  /** One shared scale for both panels so a small gap never looks as large as a big one. */
  const gapMax = Math.max(1, ...[...ins.askAbove, ...ins.askBelow].map((v) => Math.abs(v.askVsLastBps!)));
  const gapRows = (rows: MarketView[]) => rows.map((v) => ({ key: v.itemCode, label: <ItemChip code={v.itemCode} d={d} href={`/market/${encodeURIComponent(v.itemCode)}`} />, value: Math.abs(v.askVsLastBps!), display: pct(v.askVsLastBps!) }));

  return (
    <>
      <PageHero icon="chart" kicker={u.kicker.market} title={e.marketTitle} sub={<>{u.sub.market} <Link href="/economy">{e.economyHub}</Link></>}
        actions={<Source kind="api" d={d} />}
        kpis={[
          { icon: "box", label: u.itemsListed, value: nf.format(ins.items) },
          { icon: "trend", label: u.withSellers, value: nf.format(ins.withAsk), tone: "green", hint: ins.noAsk > 0 ? `${nf.format(ins.noAsk)} ${e.noAsk}` : undefined },
          { icon: "coins", label: u.withBuyers, value: nf.format(ins.withBid), tone: "gold" },
          { icon: "scale", label: u.medianSpread, value: ins.medianSpreadBps === null ? "—" : `${nf.format(ins.medianSpreadBps / 100)}%`, tone: "purple" },
        ]} />

      <section className="panel" aria-label={e.moversTitle}>
        <header><h2>{e.moversTitle}</h2><Source kind="calc" d={d} /></header>
        <Movers rows={moves} d={d} t={e} />
        <p className="hint">{e.moversNote}</p>
      </section>

      <section className="panel" aria-label={e.intelTitle}>
        <header><h2>{e.intelTitle}</h2><Source kind="calc" d={d} /></header>
        <PriceTrend rows={histories} d={d} t={e} />
        <p className="hint">{e.intelNote.replace("{n}", nf.format(histories.length))}</p>
      </section>

      <section className="panel" aria-label={e.oppTitle}>
        <header><h2>{e.oppTitle}</h2><Source kind="calc" d={d} /></header>
        <Opportunities rows={opps} d={d} t={e} />
        <p className="hint">{e.oppNote}</p>
      </section>

      <div className="grid-2">
        <section className="panel" aria-label={u.askAbove}>
          <header><h2>{u.askAbove}</h2><Source kind="calc" d={d} /></header>
          {ins.askAbove.length ? <BarList ariaLabel={u.askAbove} max={gapMax} rows={gapRows(ins.askAbove)} /> : <p className="empty-mini">{u.noGap}</p>}
        </section>
        <section className="panel" aria-label={u.askBelow}>
          <header><h2>{u.askBelow}</h2><Source kind="calc" d={d} /></header>
          {ins.askBelow.length ? <BarList ariaLabel={u.askBelow} max={gapMax} rows={gapRows(ins.askBelow)} /> : <p className="empty-mini">{u.noGap}</p>}
        </section>
      </div>
      <p className="hint">{u.gapNote}</p>
      <MarketTable rows={res.rows} d={d} m={e} />
      <p className="hint">{e.widestNote}</p>
      <Provenance meta={res.meta} m={m} />
    </>
  );
}
