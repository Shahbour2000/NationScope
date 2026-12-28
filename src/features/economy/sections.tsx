import Link from "next/link";
import { Icon } from "@/components/Icon";
import { BarList, Sparkline } from "@/features/charts/charts";
import { jobsSummary, marketView, tradesByItem, floorMatrix, statsWithShare } from "@/features/economy/analytics";
import { CountryBadge, ItemChip, ItemIcon, Metric, Money, Source, StatusBadge } from "@/features/entities/entities";
import { itemName, term, type Display } from "@/features/entities/display";
import { describeError } from "@/lib/api/errors";
import { getCompanyStats, getEquipmentFloor, getEquipmentOffers, getJobs, getMarket, getTrades } from "@/lib/data/economy";
import { formatMoney } from "@/lib/format";
import type { Messages } from "@/i18n/messages";

interface P { d: Display; m: Messages }
const Fail = ({ e, d }: { e: unknown; d: Display }) => <p className="banner" role="alert">{d.m.ui.missing}: {describeError(e).title}</p>;

export async function MarketSection({ d, m }: P) {
  const t = m.economyPage;
  try {
    const { rows, meta } = await getMarket();
    const view = marketView(rows);
    const spreads = view.filter((v) => v.spreadBps !== null).sort((a, b) => b.spreadBps! - a.spreadBps!).slice(0, 8);
    const noAsk = view.filter((v) => v.ask === null);
    const nf = new Intl.NumberFormat(d.nl);
    return (
      <section className="panel">
        <header><h2><Icon name="chart" size={18} />{t.marketTitle}</h2><Source kind="api" d={d} /></header>
        <dl className="metrics">
        </dl>
        <h3 style={{ fontSize: "0.95rem" }}>{t.widestSpreads} <Source kind="estimate" d={d} /></h3>
        <BarList ariaLabel={t.widestSpreads} rows={spreads.map((v) => ({ key: v.itemCode, label: <ItemChip code={v.itemCode} d={d} href={`/market/${encodeURIComponent(v.itemCode)}`} />, value: v.spreadBps!, display: `${nf.format(v.spreadBps! / 100)}%` }))} />
        <p className="hint">{t.widestNote}</p>
        {noAsk.length > 0 && <><h3 style={{ fontSize: "0.95rem" }}>{t.noSellers}</h3><p className="hint">{t.noSellersNote}</p><div className="stat-chips">{noAsk.map((v) => <ItemChip key={v.itemCode} code={v.itemCode} d={d} href={`/market/${encodeURIComponent(v.itemCode)}`} />)}</div></>}
        <p className="hint"><Link href="/market">{t.openMarket}</Link> · {meta.fetchedAt.replace("T", " ").replace(/\.\d+Z$/, "Z")}</p>
      </section>
    );
  } catch (e) { return <Fail e={e} d={d} />; }
}

export async function TradesSection({ d, m }: P) {
  const t = m.economyPage;
  try {
    const { rows } = await getTrades(50);
    const groups = tradesByItem(rows);
    return (
      <section className="panel">
        <header><h2><Icon name="trend" size={18} />{t.recentTrades}</h2><Source kind="calc" d={d} /></header>
        <p className="hint">{t.recentNote}</p>
        {groups.length === 0 ? <p className="empty-mini">{t.noTrades}</p> : (
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th scope="col">{t.item}</th><th scope="col" className="num">{t.trades}</th><th scope="col" className="num">{t.units}</th><th scope="col" className="num">{t.avgPrice}</th><th scope="col" className="num">{t.lastTrade}</th><th scope="col">{t.trend}</th></tr></thead>
              <tbody>
                {groups.slice(0, 12).map((g) => (
                  <tr key={g.itemCode}>
                    <td data-label={t.item}><ItemChip code={g.itemCode} d={d} href={`/market/${encodeURIComponent(g.itemCode)}`} /></td>
                    <td className="num" data-label={t.trades}>{g.trades}</td>
                    <td className="num" data-label={t.units}>{new Intl.NumberFormat(d.nl).format(g.qty)}</td>
                    <td className="num" data-label={t.avgPrice}><Money value={g.vwap.toString()} d={d} /></td>
                    <td className="num" data-label={t.lastTrade}><Money value={g.last.toString()} d={d} /></td>
                    <td data-label={t.trend}>{g.series.length >= 3 ? <Sparkline values={g.series.map((p) => Number(p.price))} ariaLabel={itemName(g.itemCode, d)} /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  } catch (e) { return <Fail e={e} d={d} />; }
}

export async function JobsSection({ d, m }: P) {
  const t = m.economyPage;
  try {
    const res = await getJobs();
    const s = jobsSummary(res.rows);
    return (
      <section className="panel">
        <header><h2><Icon name="briefcase" size={18} />{t.jobsTitle}</h2><Source kind="api" d={d} /></header>
        <dl className="metrics">
          <Metric icon="scale" label={t.wageBand} value={<>{formatMoney(res.wage.min, d.nl) ?? "—"} – {formatMoney(res.wage.max, d.nl) ?? "—"}</>} />
        </dl>
        {s.bestNet && <p className="hint">{t.bestJobs}: <ItemChip code={s.bestNet.itemCode} d={d} /> {s.bestNet.countryId ? <CountryBadge id={s.bestNet.countryId} d={d} /> : null} <Money value={s.bestNet.netPerPoint} d={d} /> <Source kind="calc" d={d} /></p>}
        {s.byCountry.length > 0 ? (
          <>
            <h3 style={{ fontSize: "0.95rem" }}>{m.pagesUi.jobsByCountry} <Source kind="calc" d={d} /></h3>
            <BarList ariaLabel={m.pagesUi.jobsByCountry} rows={s.byCountry.slice(0, 6).map((r) => ({ key: r.countryId, label: <CountryBadge id={r.countryId} d={d} />, value: Number(r.avgNet), display: <Money value={r.avgNet.toString()} d={d} /> }))} />
            <p className="hint">{t.payNote}</p>
          </>
        ) : null}
        <p className="hint"><Link href="/jobs">{t.jobsLink}</Link></p>
      </section>
    );
  } catch (e) { return <Fail e={e} d={d} />; }
}

export async function FloorSection({ d, m }: P) {
  const t = m.economyPage;
  try {
    const { rows } = await getEquipmentFloor();
    const mx = floorMatrix(rows);
    // The floor endpoint carries no item code, so one cheap page of real offers supplies the image and the tier frame.
    const offers = await getEquipmentOffers({ sort: "priceAsc", limit: 60 }).then((r) => r.rows).catch(() => []);
    const cheapest = new Map<string, (typeof offers)[number]>();
    for (const o of offers) { if (!o.slot || !o.rarity) continue; const k = `${o.slot}|${o.rarity}`; if (!cheapest.has(k)) cheapest.set(k, o); }
    const cells = mx.slots
      .flatMap((slot) => mx.rarities.map((rarity) => ({ slot, rarity, cell: mx.cell.get(`${slot}|${rarity}`) ?? null })))
      .filter((x) => x.cell !== null)
      .map((x) => ({ slot: x.slot, rarity: x.rarity, cell: x.cell! }));
    const nf = new Intl.NumberFormat(d.nl);
    return (
      <section className="panel">
        <header><h2><Icon name="box" size={18} />{t.floorTitle}</h2><Source kind="api" d={d} /></header>
        {cells.length === 0 ? <p className="empty-mini">{t.floorNoOffers}</p> : (
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th scope="col">{t.slot}</th><th scope="col">{t.rarity}</th><th scope="col">{t.item}</th><th scope="col" className="num">{t.price}</th><th scope="col" className="num">{t.offersCount}</th></tr></thead>
              <tbody>
                {cells.map(({ slot, rarity, cell }) => {
                  const o = cheapest.get(`${slot}|${rarity}`);
                  return (
                    <tr key={`${slot}|${rarity}`}>
                      <td data-label={t.slot}>{term("slot", slot, d)}</td>
                      <td data-label={t.rarity}><StatusBadge value={rarity} group="rarity" d={d} /></td>
                      <td data-label={t.item}>
                        {o ? (
                          <Link className="ichip" href={`/equipment?slot=${encodeURIComponent(slot)}&rarity=${encodeURIComponent(rarity)}`}>
                            <ItemIcon code={o.itemCode} rarity={rarity} />
                            <span>{itemName(o.itemCode, d)}</span>
                          </Link>
                        ) : <span className="muted">—</span>}
                      </td>
                      <td className="num" data-label={t.price}><Money value={cell.low} d={d} /></td>
                      <td className="num" data-label={t.offersCount}>{nf.format(cell.offers)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint"><Link href="/equipment-floor">{t.floorTitle}</Link> · <Link href="/equipment">{t.equipmentLink}</Link></p>
      </section>
    );
  } catch (e) { return <Fail e={e} d={d} />; }
}

export async function CompaniesSection({ d, m }: P) {
  const t = m.economyPage;
  const c = m.companiesPage;
  try {
    const res = await getCompanyStats();
    const nf = new Intl.NumberFormat(d.nl);
    const total = res.totals?.companies ?? 0;
    const top = statsWithShare(res.rows, total).slice(0, 8);
    return (
      <section className="panel">
        <header><h2><Icon name="factory" size={18} />{c.statsTitle}</h2><Source kind="calc" d={d} /></header>
        {res.totals && <dl className="metrics"><Metric icon="users" label={c.workers} value={nf.format(res.totals.workers ?? 0)} /></dl>}
        <BarList ariaLabel={c.byProduct} rows={top.map((r) => ({ key: r.itemCode, label: <ItemChip code={r.itemCode} d={d} />, value: r.companies, display: `${nf.format(r.companies)}${r.sharePct != null ? ` · ${r.sharePct}%` : ""}` }))} />
        <p className="hint"><Link href="/company-stats">{t.companiesLink}</Link></p>
      </section>
    );
  } catch (e) { return <Fail e={e} d={d} />; }
}

/** Headline numbers for the Economy hub. Each figure comes from an already-cached call; a failed source simply drops its tiles. */
export async function EconomyKpis({ d, m }: P) {
  const t = m.economyPage, u = m.pagesUi, nf = new Intl.NumberFormat(d.nl);
  const [mk, jobs, co] = await Promise.allSettled([getMarket(), getJobs(), getCompanyStats()]);
  const kpis = [];
  if (mk.status === "fulfilled") { const v = marketView(mk.value.rows); kpis.push({ icon: "box" as const, label: u.itemsListed, value: nf.format(v.length) }, { icon: "trend" as const, label: t.noSellers, value: nf.format(v.filter((x) => x.ask === null).length), tone: "red" as const }); }
  if (jobs.status === "fulfilled") { const s = jobsSummary(jobs.value.rows); kpis.push({ icon: "briefcase" as const, label: t.jobsTitle, value: nf.format(s.count), tone: "green" as const }, { icon: "coins" as const, label: t.jobsMedian, value: <Money value={s.medianNet?.toString()} d={d} />, tone: "gold" as const }); }
  if (co.status === "fulfilled" && co.value.totals) kpis.push({ icon: "factory" as const, label: m.companiesPage.companies, value: nf.format(co.value.totals.companies), tone: "purple" as const });
  if (kpis.length === 0) return null;
  return (
    <div className="kpis" role="list">
      {kpis.map((k) => (
        <div className="kpi" role="listitem" key={k.label}><span className="kpi-ico" data-tone={k.tone}><Icon name={k.icon} size={22} /></span><span className="kpi-body"><span className="kpi-val">{k.value}</span><span className="kpi-label" title={k.label}>{k.label}</span></span></div>
      ))}
    </div>
  );
}
