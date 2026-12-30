import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CountryBadge, ItemChip, PlayerChip, RegionLink } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { getCitizensSnapshot, getCompaniesSnapshot, getCountriesSnapshot } from "@/lib/data/snapshots";

export const metadata = { title: "Citizens and their companies" };

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

export default async function CitizensPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [companies, citizens, countries, locale] = await Promise.all([
    getCompaniesSnapshot(), getCitizensSnapshot(), getCountriesSnapshot(), getLocale(),
  ]);
  const m = STATS[locale].citizensPage;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);

  const id = param(sp, "c") ?? "eg";
  const q = (param(sp, "q") ?? "").trim().toLowerCase();
  const countryList = countries ? Object.values(countries.countries).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const people = citizens?.countries[id] ?? [];
  const personIds = new Set(people.map((p) => p.id));
  const all = companies?.companies ?? [];
  const owned = all.filter((c) => c.ownerId && personIds.has(c.ownerId));
  const inside = all.filter((c) => c.countryId === id);
  const owners = new Set(owned.map((c) => c.ownerId));
  const abroadCount = owned.filter((c) => c.countryId !== id).length;

  const distribution = Object.entries(owned.reduce<Record<string, number>>((acc, c) => {
    const key = c.countryId ?? "?";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);

  const shown = (q ? owned.filter((c) => (c.name ?? "").toLowerCase().includes(q)) : owned).slice(0, 80);
  const insideShown = (q ? inside.filter((c) => (c.name ?? "").toLowerCase().includes(q)) : inside).slice(0, 80);

  return (
    <>
      <div className="page-head"><h1><Icon name="briefcase" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>

      {!companies || !citizens ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          <form method="get" className="filterbar" style={{ alignItems: "end" }}>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.pick}</span>
              <select name="c" defaultValue={id} style={{ minBlockSize: "2.6rem" }}>
                {countryList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
              <span className="muted" style={{ fontSize: "0.8rem" }}>{m.search}</span>
              <input type="search" name="q" defaultValue={q} />
            </label>
            <button type="submit" className="btn">{m.show}</button>
          </form>

          <dl className="stats">
            <div className="stat"><dt>{m.citizens}</dt><dd>{nf.format(people.length)}</dd></div>
            <div className="stat"><dt>{m.withCompanies}</dt><dd>{nf.format(owners.size)}</dd></div>
            <div className="stat"><dt>{m.companies}</dt><dd>{nf.format(owned.length)}</dd></div>
            <div className="stat"><dt>{m.inside}</dt><dd>{nf.format(owned.length - abroadCount)}</dd></div>
            <div className="stat"><dt>{m.abroad}</dt><dd>{nf.format(abroadCount)}</dd></div>
          </dl>

          <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "1.2rem 0 0.6rem" }}>{m.distribution}</h2>
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th scope="col">{m.country}</th><th scope="col" className="num">{m.companies}</th></tr></thead>
              <tbody>
                {distribution.map(([cid, count]) => (
                  <tr key={cid}><td><CountryBadge id={cid} d={d} /></td><td className="num">{nf.format(count)}</td></tr>
                ))}
                {distribution.length === 0 ? <tr><td colSpan={2}>{m.none}</td></tr> : null}
              </tbody>
            </table>
          </div>

          <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "1.4rem 0 0.6rem" }}>{m.companies}</h2>
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{m.company}</th><th scope="col">{m.product}</th><th scope="col">{m.country}</th>
                  <th scope="col">{m.region}</th><th scope="col" className="num">{m.workers}</th><th scope="col" className="num">{m.level}</th>
                  <th scope="col" className="num">{m.value}</th><th scope="col">{m.created}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td data-label={m.company}><Link href={`/companies/${encodeURIComponent(c.id)}`}>{c.name ?? c.id}</Link></td>
                    <td data-label={m.product}>{c.itemCode ? <ItemChip code={c.itemCode} d={d} /> : "—"}</td>
                    <td data-label={m.country}>{c.countryId ? <CountryBadge id={c.countryId} d={d} /> : "—"}</td>
                    <td data-label={m.region}>{c.regionId ? <RegionLink id={c.regionId} d={d} /> : "—"}</td>
                    <td className="num" data-label={m.workers}>{c.workers === null ? "—" : nf.format(c.workers)}</td>
                    <td className="num" data-label={m.level}>{c.level === null ? "—" : nf.format(c.level)}</td>
                    <td className="num" data-label={m.value}>{formatMoney(c.value, d.nl) ?? "—"}</td>
                    <td data-label={m.created}>{formatDate(c.createdAt, d.nl) ?? "—"}</td>
                  </tr>
                ))}
                {shown.length === 0 ? <tr><td colSpan={8}>{m.none}</td></tr> : null}
              </tbody>
            </table>
          </div>

          <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "1.4rem 0 0.6rem" }}>{m.insideTable} · {nf.format(inside.length)}</h2>
          <p className="note">{m.insideTableNote}</p>
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{m.company}</th><th scope="col">{m.product}</th><th scope="col">{m.owner}</th>
                  <th scope="col">{m.region}</th><th scope="col" className="num">{m.workers}</th><th scope="col" className="num">{m.value}</th>
                </tr>
              </thead>
              <tbody>
                {insideShown.map((c) => {
                  const ownerCountry = c.ownerId ? citizens.byUser[c.ownerId] : undefined;
                  return (
                    <tr key={c.id}>
                      <td data-label={m.company}><Link href={`/companies/${encodeURIComponent(c.id)}`}>{c.name ?? c.id}</Link></td>
                      <td data-label={m.product}>{c.itemCode ? <ItemChip code={c.itemCode} d={d} /> : "—"}</td>
                      <td data-label={m.owner}>
                        <span className="pline">{ownerCountry ? <CountryBadge id={ownerCountry} d={d} /> : null}{c.ownerId ? <PlayerChip id={c.ownerId} name={c.ownerName ?? "—"} d={d} /> : <span>{c.ownerName ?? "—"}</span>}</span>
                      </td>
                      <td data-label={m.region}>{c.regionId ? <RegionLink id={c.regionId} d={d} /> : "—"}</td>
                      <td className="num" data-label={m.workers}>{c.workers === null ? "—" : nf.format(c.workers)}</td>
                      <td className="num" data-label={m.value}>{formatMoney(c.value, d.nl) ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="note">{m.note}</p>
          <p className="provenance">
            {m.snapshot} <time dateTime={companies.generatedAt}>{formatDateTime(companies.generatedAt, d.nl, "UTC") ?? companies.generatedAt}</time>
          </p>
        </>
      )}
    </>
  );
}
