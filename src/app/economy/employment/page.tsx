import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CountryBadge, ItemChip, RegionLink } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { getCitizensSnapshot, getCompaniesSnapshot, getCountriesSnapshot } from "@/lib/data/snapshots";

export const metadata = { title: "Employment" };

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

export default async function EmploymentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [companies, citizens, countries, locale] = await Promise.all([
    getCompaniesSnapshot(), getCitizensSnapshot(), getCountriesSnapshot(), getLocale(),
  ]);
  const m = STATS[locale].employmentPage;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);

  const workerCountry = param(sp, "wc") ?? "";
  const ownerCountry = param(sp, "oc") ?? "";
  const same = param(sp, "same") === "1";
  const countryList = countries ? Object.values(countries.countries).sort((a, b) => a.name.localeCompare(b.name)) : [];

  const byUser = citizens?.byUser ?? {};
  const rows = (companies?.companies ?? []).flatMap((c) =>
    c.employees.map((e) => ({
      company: c,
      userId: e.userId,
      username: e.username,
      wagePerPoint: e.wagePerPoint,
      workCount: e.workCount,
      hiredAt: e.hiredAt,
      workerCountryId: byUser[e.userId] ?? null,
      ownerCountryId: c.ownerId ? byUser[c.ownerId] ?? null : null,
    })),
  );

  const filtered = rows.filter((r) =>
    (!workerCountry || r.workerCountryId === workerCountry) &&
    (!ownerCountry || r.ownerCountryId === ownerCountry) &&
    (!same || (r.workerCountryId !== null && r.workerCountryId === r.ownerCountryId)),
  );
  const hiring = new Set(filtered.map((r) => r.company.id)).size;
  const sameCount = filtered.filter((r) => r.workerCountryId !== null && r.workerCountryId === r.ownerCountryId).length;

  const select = (name: string, label: string, value: string) => (
    <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
      <span className="muted" style={{ fontSize: "0.8rem" }}>{label}</span>
      <select name={name} defaultValue={value} style={{ minBlockSize: "2.6rem" }}>
        <option value="">{m.all}</option>
        {countryList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="page-head"><h1><Icon name="users" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>

      {!companies || !citizens ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          <form method="get" className="filterbar" style={{ alignItems: "end" }}>
            {select("wc", m.pickWorker, workerCountry)}
            {select("oc", m.pickOwner, ownerCountry)}
            <label className="check"><span><input type="checkbox" name="same" value="1" defaultChecked={same} /> {m.onlySame}</span></label>
            <button type="submit" className="btn">{d.m.ui.apply}</button>
          </form>

          <dl className="stats">
            <div className="stat"><dt>{m.workers}</dt><dd>{nf.format(filtered.length)}</dd></div>
            <div className="stat"><dt>{m.hiring}</dt><dd>{nf.format(hiring)}</dd></div>
            <div className="stat"><dt>{m.sameNationality}</dt><dd>{nf.format(sameCount)}</dd></div>
          </dl>

          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{m.worker}</th><th scope="col">{m.employer}</th><th scope="col">{m.company}</th>
                  <th scope="col">{m.place}</th><th scope="col" className="num">{m.wage}</th><th scope="col" className="num">{m.shifts}</th><th scope="col">{m.hired}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 200).map((r) => (
                  <tr key={`${r.company.id}-${r.userId}`}>
                    <td data-label={m.worker}>
                      <span className="pline">
                        {r.workerCountryId ? <CountryBadge id={r.workerCountryId} d={d} link={false} /> : null}
                        <Link href={`/players/${encodeURIComponent(r.userId)}`}>{r.username}</Link>
                      </span>
                    </td>
                    <td data-label={m.employer}>
                      <span className="pline">
                        {r.ownerCountryId ? <CountryBadge id={r.ownerCountryId} d={d} link={false} /> : null}
                        <span>{r.company.ownerName ?? "—"}</span>
                      </span>
                    </td>
                    <td data-label={m.company}>
                      <span className="pline">
                        <Link href={`/companies/${encodeURIComponent(r.company.id)}`}>{r.company.name ?? r.company.id}</Link>
                        {r.company.itemCode ? <ItemChip code={r.company.itemCode} d={d} /> : null}
                      </span>
                    </td>
                    <td data-label={m.place}>
                      <span className="pline">
                        {r.company.countryId ? <CountryBadge id={r.company.countryId} d={d} /> : null}
                        {r.company.regionId ? <RegionLink id={r.company.regionId} d={d} /> : null}
                      </span>
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }} data-label={m.wage}>{formatMoney(r.wagePerPoint, d.nl) ?? "—"}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }} data-label={m.shifts}>{r.workCount === null ? "—" : nf.format(r.workCount)}</td>
                    <td style={{ whiteSpace: "nowrap" }} data-label={m.hired}>{formatDate(r.hiredAt, d.nl) ?? "—"}</td>
                  </tr>
                ))}
                {filtered.length === 0 ? <tr><td colSpan={7}>{m.none}</td></tr> : null}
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
