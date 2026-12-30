import Link from "next/link";
import { Flag, ItemChip } from "@/features/entities/entities";
import { countryName, type Display } from "@/features/entities/display";
import type { Messages } from "@/i18n/messages";
import type { ItemIntel, Mover, Opportunity } from "./intel";

type T = Messages["economyPage"];

const gold = (nl: string, v: bigint | null): string => {
  if (v === null) return "—";
  const n = Number(v) / 10_000;
  return new Intl.NumberFormat(nl, { maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);
};
const pct = (nl: string, v: number | null): string => (v === null ? "—" : `${new Intl.NumberFormat(nl, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(v)}%`);

export function Movers({ rows, d, t }: { rows: Mover[]; d: Display; t: T }) {
  if (rows.length === 0) return <p className="empty-mini">{t.intelNoHistory}</p>;
  return (
    <ul className="movers">
      {rows.map((r) => (
        <li key={r.itemCode} className="mover">
          <ItemChip code={r.itemCode} d={d} href={`/market/${encodeURIComponent(r.itemCode)}/history`} />
          <span className="mover-px">{gold(d.nl, r.price)}</span>
          <span className={`mover-chg ${r.changePct >= 0 ? "up" : "down"}`}>{pct(d.nl, r.changePct)}</span>
          {r.volume !== null && <span className="mover-vol">{new Intl.NumberFormat(d.nl).format(r.volume)}</span>}
        </li>
      ))}
    </ul>
  );
}

export function PriceTrend({ rows, d, t }: { rows: ItemIntel[]; d: Display; t: T }) {
  const shown = rows.filter((r) => r.d30.n > 0);
  if (shown.length === 0) return <p className="empty-mini">{t.intelNoHistory}</p>;
  return (
    <div className="tablewrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t.item}</th>
            <th scope="col" className="num">{t.last}</th>
            <th scope="col" className="num">{t.avg7}</th>
            <th scope="col" className="num">{t.avg30}</th>
            <th scope="col" className="num">{t.change30}</th>
            <th scope="col" className="num">{t.range30}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.itemCode}>
              <td><ItemChip code={r.itemCode} d={d} href={`/market/${encodeURIComponent(r.itemCode)}/history`} /></td>
              <td className="num" data-label={t.last}>{gold(d.nl, r.points.length > 0 ? r.points[r.points.length - 1]!.price : null)}</td>
              <td className="num" data-label={t.avg7}>{gold(d.nl, r.d7.avg)}</td>
              <td className="num" data-label={t.avg30}>{gold(d.nl, r.d30.avg)}</td>
              <td className="num" data-label={t.change30}><span className={r.d30.changePct === null ? "" : r.d30.changePct >= 0 ? "up" : "down"}>{pct(d.nl, r.d30.changePct)}</span></td>
              <td className="num rng" data-label={t.range30}>{gold(d.nl, r.d30.low)} – {gold(d.nl, r.d30.high)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Opportunities({ rows, d, t }: { rows: Opportunity[]; d: Display; t: T }) {
  if (rows.length === 0) return <p className="empty-mini">{t.intelNoHistory}</p>;
  return (
    <div className="tablewrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t.item}</th>
            <th scope="col">{t.bestRegion}</th>
            <th scope="col" className="num">{t.bonus}</th>
            <th scope="col" className="num">{t.last}</th>
            <th scope="col" className="num">{t.prodCost}</th>
            <th scope="col" className="num">{t.margin}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.itemCode}>
              <td><ItemChip code={o.itemCode} d={d} href={`/market/${encodeURIComponent(o.itemCode)}/history`} /></td>
              <td data-label={t.bestRegion}>
                {o.best === null ? <span className="dim">{t.noDeposit}</span> : (
                  <span className="regcell">
                    {o.best.countryId && /^[A-Za-z0-9_-]{1,80}$/.test(o.best.countryId) ? (
                      <Link href={`/countries/${encodeURIComponent(o.best.countryId)}`} className="regcell-link">
                        <Flag id={o.best.countryId} d={d} />
                        <span dir="auto">{countryName(o.best.countryId, d.dir) || o.best.regionId}</span>
                      </Link>
                    ) : <span dir="auto">{countryName(o.best.countryId ?? "", d.dir) || o.best.regionId}</span>}
                    {o.regions > 1 && <small>{t.plusRegions.replace("{n}", String(o.regions - 1))}</small>}
                  </span>
                )}
              </td>
              <td className="num" data-label={t.bonus}>{o.best === null ? "—" : pct(d.nl, o.best.bonus)}</td>
              <td className="num" data-label={t.last}>{gold(d.nl, o.price)}</td>
              <td className="num" data-label={t.prodCost}>{o.kind === "raw" ? <span className="dim">{t.rawGood}</span> : gold(d.nl, o.cost)}</td>
              <td className="num" data-label={t.margin}>{o.marginPct === null ? "—" : <span className={o.marginPct >= 0 ? "up" : "down"}>{pct(d.nl, o.marginPct)}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
