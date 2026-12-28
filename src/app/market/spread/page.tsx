import { Icon } from "@/components/Icon";
import { CountryBadge, ItemChip } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDateTime } from "@/lib/format";
import { getCountriesSnapshot, getMarketSnapshot } from "@/lib/data/snapshots";

export const metadata = { title: "Market spread" };

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

export default async function MarketSpreadPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [market, countries, locale] = await Promise.all([getMarketSnapshot(), getCountriesSnapshot(), getLocale()]);
  const m = STATS[locale].marketSpread;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl, { maximumFractionDigits: 0 });
  // The API sends every amount in 1/10,000 gold. Two decimals once a unit costs a gold
  // or more, four below that so a 0.08-gold material does not round to nothing.
  const gold = (raw: number | null) => {
    if (raw === null) return "—";
    const value = raw / 10000;
    return new Intl.NumberFormat(d.nl, { minimumFractionDigits: 2, maximumFractionDigits: value >= 1 ? 2 : 4 }).format(value);
  };
  const q = (param(sp, "q") ?? "").trim().toLowerCase();

  const items = market ? market.items.filter((i) => !q || i.itemCode.toLowerCase().includes(q)) : [];
  const rows = [...items].sort((a, b) => (b.spreadPercent ?? -999) - (a.spreadPercent ?? -999));
  const producers = (code: string) =>
    countries ? Object.values(countries.countries).filter((c) => c.specializedItem === code).map((c) => c.id) : [];

  const withAsks = items.filter((i) => i.bestAsk !== null).length;
  const withBids = items.filter((i) => i.bestBid !== null).length;
  const volume = items.reduce((n, i) => n + (i.volume24h ?? 0), 0);

  return (
    <>
      <div className="page-head"><h1><Icon name="coins" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 0.9rem", maxInlineSize: "62rem" }}>{m.intro}</p>
      <p className="note" style={{ maxInlineSize: "62rem" }}>{m.gap}</p>

      {!market ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          <dl className="stats">
            <div className="stat"><dt>{m.withAsks}</dt><dd>{nf.format(withAsks)}</dd></div>
            <div className="stat"><dt>{m.withBids}</dt><dd>{nf.format(withBids)}</dd></div>
            <div className="stat"><dt>{m.volumeTotal}</dt><dd>{nf.format(volume)}</dd></div>
          </dl>

          <form method="get" className="filterbar" style={{ alignItems: "end" }}>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.search}</span>
              <input type="search" name="q" defaultValue={q} />
            </label>
            <button type="submit" className="btn">{d.m.ui.apply}</button>
          </form>

          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{m.item}</th>
                  <th scope="col" className="num">{m.buyAt} <span className="muted">{d.m.ui.gold}</span></th>
                  <th scope="col" className="num">{m.sellAt} <span className="muted">{d.m.ui.gold}</span></th>
                  <th scope="col" className="num">{m.spread} <span className="muted">{d.m.ui.gold}</span></th>
                  <th scope="col" className="num">{m.spreadPercent}</th>
                  <th scope="col" className="num">{m.volume}</th>
                  <th scope="col">{m.specialty}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.itemCode}>
                    <td data-label={m.item}><ItemChip code={i.itemCode} d={d} /></td>
                    <td className="num" style={{ whiteSpace: "nowrap" }} data-label={m.buyAt}>{i.bestAsk === null ? "—" : <>{gold(i.bestAsk)} <span className="muted">({nf.format(i.askQty ?? 0)} {m.units})</span></>}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }} data-label={m.sellAt}>{i.bestBid === null ? "—" : <>{gold(i.bestBid)} <span className="muted">({nf.format(i.bidQty ?? 0)} {m.units})</span></>}</td>
                    <td className="num" data-label={m.spread}>{gold(i.spread)}</td>
                    <td className="num" data-label={m.spreadPercent}>
                      {i.spreadPercent === null ? "—" : <span className="badge" data-tone={i.spreadPercent > 0 ? "good" : "bad"}>{i.spreadPercent.toFixed(1)}%</span>}
                    </td>
                    <td className="num" data-label={m.volume}>{i.volume24h === null ? "—" : nf.format(i.volume24h)}</td>
                    <td data-label={m.specialty}>
                      <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "0.3rem" }}>
                        {producers(i.itemCode).slice(0, 4).map((cid) => <CountryBadge key={cid} id={cid} d={d} />)}
                      </span>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 ? <tr><td colSpan={7}>{m.none}</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="note">{m.note}</p>
          <p className="provenance">
            {m.snapshot} <time dateTime={market.generatedAt}>{formatDateTime(market.generatedAt, d.nl, "UTC") ?? market.generatedAt}</time>
          </p>
        </>
      )}
    </>
  );
}
