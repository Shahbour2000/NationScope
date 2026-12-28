import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { CountryBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDate, formatDateTime } from "@/lib/format";
import { getCountriesSnapshot, getRecordsSnapshot } from "@/lib/data/snapshots";

export const metadata = { title: "30-day record" };

const idOk = (id: string) => /^[A-Za-z0-9_-]{1,80}$/.test(id);

export default async function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idOk(id)) notFound();
  const [records, countries, locale] = await Promise.all([getRecordsSnapshot(), getCountriesSnapshot(), getLocale()]);
  const m = STATS[locale].record;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl, { maximumFractionDigits: 0 });

  const country = countries?.countries[id] ?? null;
  const record = records?.countries[id] ?? null;

  const dealtByDay = record?.dealtByDay ?? {};
  const maxDay = Math.max(1, ...Object.values(dealtByDay));
  const topDamaged = records
    ? Object.entries(records.countries)
        .filter(([cid, r]) => r.taken > 0 && countries?.countries[cid])
        .sort((a, b) => b[1].taken - a[1].taken)
        .slice(0, 5)
    : [];
  const topDealt = records
    ? Object.entries(records.countries)
        .filter(([cid, r]) => r.dealt > 0 && countries?.countries[cid])
        .sort((a, b) => b[1].dealt - a[1].dealt)
        .slice(0, 5)
    : [];

  return (
    <>
      <div className="page-head">
        <h1><Icon name="battle" size={26} />{m.title}{country ? <> · {country.name}</> : null}</h1>
      </div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>

      {!records || !record ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          <dl className="stats">
            <div className="stat"><dt>{m.dealt}</dt><dd>{nf.format(record.dealt)}</dd></div>
            <div className="stat"><dt>{m.taken}</dt><dd>{nf.format(record.taken)}</dd></div>
            <div className="stat"><dt>{m.wins}</dt><dd>{nf.format(record.wins)}</dd></div>
            <div className="stat"><dt>{m.losses}</dt><dd>{nf.format(record.losses)}</dd></div>
            <div className="stat"><dt>{m.battles}</dt><dd>{nf.format(record.battles)}</dd></div>
          </dl>

          <section style={{ marginBlock: "1.4rem" }}>
            <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.perDay}</h2>
            <div style={{ display: "flex", alignItems: "flex-end", gap: "2px", blockSize: "7rem" }} role="img" aria-label={m.perDay}>
              {records.days.map((day) => {
                const value = dealtByDay[day] ?? 0;
                return (
                  <div key={day} title={`${day} · ${nf.format(value)}`} style={{ flex: 1, minInlineSize: "4px", blockSize: `${Math.max(2, (value / maxDay) * 100)}%`, background: "linear-gradient(180deg, var(--brand-cyan), rgba(25,200,255,0.25))", borderRadius: "2px 2px 0 0" }} />
                );
              })}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#6f7c99", marginBlockStart: "0.3rem" }}>
              <span>{formatDate(records.window.from, d.nl)}</span>
              <span>{formatDate(records.window.to, d.nl)}</span>
            </div>
          </section>

          <div className="grid-2" style={{ gap: "1rem" }}>
            <section>
              <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.mostDamaged}</h2>
              <table className="table">
                <tbody>
                  {topDamaged.map(([cid, r], i) => (
                    <tr key={cid}>
                      <td className="num" style={{ inlineSize: "2rem" }}>{i + 1}</td>
                      <td><CountryBadge id={cid} d={d} /></td>
                      <td className="num">{nf.format(r.taken)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section>
              <h2 style={{ fontSize: "0.95rem", color: "#8b97b3", fontWeight: 600, margin: "0 0 0.6rem" }}>{m.mostDamageDealt}</h2>
              <table className="table">
                <tbody>
                  {topDealt.map(([cid, r], i) => (
                    <tr key={cid}>
                      <td className="num" style={{ inlineSize: "2rem" }}>{i + 1}</td>
                      <td><CountryBadge id={cid} d={d} /></td>
                      <td className="num">{nf.format(r.dealt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <p className="note">{m.note}</p>
          <p className="provenance">
            {m.window}: {formatDate(records.window.from, d.nl)} → {formatDate(records.window.to, d.nl)} · {m.snapshot}{" "}
            <time dateTime={records.generatedAt}>{formatDateTime(records.generatedAt, d.nl, "UTC") ?? records.generatedAt}</time>
            {record.listTruncated ? <> · <Link href={`/countries/${id}`}>{country?.name ?? id}</Link></> : null}
          </p>
        </>
      )}
    </>
  );
}
