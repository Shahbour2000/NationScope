import { Icon } from "@/components/Icon";
import { CountryBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDateTime } from "@/lib/format";
import { getCountriesSnapshot, type SnapCountry } from "@/lib/data/snapshots";

export const metadata = { title: "Damage per citizen" };

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

const damageOf = (c: SnapCountry) => Number(c.damage ?? 0);
const perCitizen = (c: SnapCountry) => ((c.citizens ?? 0) > 0 ? damageOf(c) / (c.citizens as number) : 0);

export default async function DamageRankPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [snapshot, locale] = await Promise.all([getCountriesSnapshot(), getLocale()]);
  const m = STATS[locale].damageRank;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl, { maximumFractionDigits: 0 });

  const min = [1, 10, 25, 50, 100].includes(Number(param(sp, "min"))) ? Number(param(sp, "min")) : 10;
  const sort = param(sp, "sort") === "total" ? "total" : "per";
  const q = (param(sp, "q") ?? "").trim().toLowerCase();

  const all = snapshot ? Object.values(snapshot.countries) : [];
  const eligible = all.filter((c) => damageOf(c) > 0 && (c.citizens ?? 0) >= min && (!q || c.name.toLowerCase().includes(q)));
  const rows = [...eligible]
    .sort((a, b) => (sort === "total" ? damageOf(b) - damageOf(a) : perCitizen(b) - perCitizen(a)))
    .slice(0, 60);
  const totalDamage = eligible.reduce((n, c) => n + damageOf(c), 0);
  const leader = rows[0] ?? null;

  return (
    <>
      <div className="page-head"><h1><Icon name="war" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>

      {!snapshot ? (
        <p className="banner" role="status">{STATS[locale].compare.loading}</p>
      ) : (
        <>
          <dl className="stats">
            <div className="stat"><dt>{m.counted}</dt><dd>{nf.format(eligible.length)}</dd></div>
            <div className="stat"><dt>{m.worldDamage}</dt><dd>{nf.format(totalDamage)}</dd></div>
            <div className="stat"><dt>{m.leader}</dt><dd>{leader ? <CountryBadge id={leader.id} d={d} /> : "—"}</dd></div>
          </dl>

          <form method="get" className="filterbar" style={{ alignItems: "end" }}>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.search}</span>
              <input type="search" name="q" defaultValue={q} />
            </label>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.minCitizens}</span>
              <select name="min" defaultValue={String(min)} style={{ minBlockSize: "2.6rem" }}>
                {[1, 10, 25, 50, 100].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.sortBy}</span>
              <select name="sort" defaultValue={sort} style={{ minBlockSize: "2.6rem" }}>
                <option value="per">{m.byPerCitizen}</option>
                <option value="total">{m.byTotal}</option>
              </select>
            </label>
            <button type="submit" className="btn">{d.m.ui.apply}</button>
          </form>

          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col" className="num">{m.rank}</th>
                  <th scope="col">{m.country}</th>
                  <th scope="col" className="num">{m.citizens}</th>
                  <th scope="col" className="num">{m.total}</th>
                  <th scope="col" className="num">{m.perCitizen}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={c.id}>
                    <td className="num" data-label={m.rank}>{i + 1}</td>
                    <td data-label={m.country}><CountryBadge id={c.id} d={d} /></td>
                    <td className="num" data-label={m.citizens}>{nf.format(c.activeCitizens ?? 0)} <span className="muted">/ {nf.format(c.citizens ?? 0)}</span></td>
                    <td className="num" data-label={m.total}>{nf.format(damageOf(c))}</td>
                    <td className="num" data-label={m.perCitizen}><b>{nf.format(Math.round(perCitizen(c)))}</b></td>
                  </tr>
                ))}
                {rows.length === 0 ? <tr><td colSpan={5}>{m.none}</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="note">{m.note}</p>
          <p className="provenance">
            {m.snapshot} <time dateTime={snapshot.generatedAt}>{formatDateTime(snapshot.generatedAt, d.nl, "UTC") ?? snapshot.generatedAt}</time>
          </p>
        </>
      )}
    </>
  );
}
