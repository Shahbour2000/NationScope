import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { CountryBadge, ItemChip } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import type { Display } from "@/features/entities/display";
import { getLocale } from "@/i18n";
import { STATS } from "@/i18n/stats";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getCountriesSnapshot, type SnapCountry } from "@/lib/data/snapshots";

export const metadata = { title: "Compare countries" };

const param = (sp: Record<string, string | string[] | undefined>, key: string): string | undefined => {
  const v = sp[key];
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
};

interface Row {
  key: string;
  label: string;
  better?: "high" | "low";
  raw?: (c: SnapCountry) => number | null;
  node: (c: SnapCountry) => ReactNode;
}

const damageOf = (c: SnapCountry) => (c.damage ? Number(c.damage) : 0);
const perCitizen = (c: SnapCountry) => ((c.citizens ?? 0) > 0 ? damageOf(c) / (c.citizens as number) : null);

/** Side-by-side metric table. Server-rendered: no client JS, no requests. */
function CompareTable({ countries, d, labels }: { countries: SnapCountry[]; d: Display; labels: (typeof STATS)["en"]["compare"] }) {
  const nf = new Intl.NumberFormat(d.nl, { maximumFractionDigits: 0 });
  const gold = (v: string | null | undefined) => (v ? formatMoney(v, d.nl) ?? "—" : "—");
  const count = (v: number | null | undefined) => (v === null || v === undefined ? "—" : nf.format(v));

  const bonuses = (c: SnapCountry) => {
    const effects = c.party?.effects ?? {};
    const keys = ["damagePercent", "productProductionPercent", "attackOutsideCorePercent", "resistanceGrowthPercent"];
    const chips = keys.filter((k) => typeof effects[k] === "number" && effects[k] !== 0).map((k) => {
      const value = effects[k] as number;
      const label = (d.m.t.effect as Record<string, string>)[k] ?? k;
      return <span className="badge" key={k} data-tone={value > 0 ? "good" : "bad"}>{label} {value > 0 ? "+" : ""}{value}%</span>;
    });
    return chips.length ? <span className="pline" style={{ flexWrap: "wrap", gap: "0.25rem" }}>{chips}</span> : <span className="muted">—</span>;
  };

  const rows: Row[] = [
    { key: "citizens", label: labels.citizens, better: "high", raw: (c) => c.activeCitizens ?? c.citizens, node: (c) => <>{count(c.activeCitizens)} <span className="muted">/ {count(c.citizens)}</span></> },
    { key: "regions", label: labels.regions, better: "high", raw: (c) => c.regions, node: (c) => count(c.regions) },
    { key: "core", label: labels.core, better: "high", raw: (c) => c.coreHeld, node: (c) => <>{count(c.coreHeld)} <span className="muted">/ {count(c.coreRegions)}</span></> },
    { key: "development", label: labels.development, better: "high", raw: (c) => c.development, node: (c) => <>{count(c.development)}{c.worldSharePercent !== null ? <span className="muted"> · {c.worldSharePercent}% {labels.share}</span> : null}</> },
    { key: "damage", label: labels.damage, better: "high", raw: damageOf, node: (c) => count(damageOf(c)) },
    { key: "perCitizen", label: labels.perCitizen, better: "high", raw: perCitizen, node: (c) => (perCitizen(c) === null ? "—" : nf.format(Math.round(perCitizen(c) as number))) },
    { key: "treasury", label: labels.treasury, better: "high", raw: (c) => (c.treasury.money ? Number(c.treasury.money) : null), node: (c) => <>{gold(c.treasury.money)} <span className="muted">{d.m.ui.gold}</span></> },
    { key: "revenue", label: labels.revenueToday, better: "high", raw: (c) => (c.taxes?.revenueToday ? Number(c.taxes.revenueToday) : null), node: (c) => gold(c.taxes?.revenueToday) },
    { key: "incomeTax", label: labels.incomeTax, better: "low", raw: (c) => c.incomeTax, node: (c) => (c.incomeTax === null ? "—" : `${c.incomeTax}%`) },
    { key: "marketTax", label: labels.marketTax, better: "low", raw: (c) => c.marketTax, node: (c) => (c.marketTax === null ? "—" : `${c.marketTax}%`) },
    { key: "bonuses", label: labels.bonuses, node: bonuses },
    { key: "specialty", label: labels.specialty, node: (c) => (c.specializedItem ? <ItemChip code={c.specializedItem} d={d} /> : <span className="muted">—</span>) },
    { key: "alliance", label: labels.alliance, node: (c) => (c.alliance ? <Link href={`/alliances/${encodeURIComponent(c.alliance.id)}`}>{c.alliance.name}</Link> : <span className="muted">{labels.none}</span>) },
    { key: "enemy", label: labels.enemy, node: (c) => (c.enemy ? <CountryBadge id={c.enemy.countryId} d={d} /> : <span className="muted">{labels.none}</span>) },
    { key: "pacts", label: labels.pacts, better: "high", raw: (c) => c.pacts.filter((p) => p.status === "active").length, node: (c) => <>{count(c.pacts.filter((p) => p.status === "active").length)} <span className="muted">/ {count(c.pacts.length)}</span></> },
    { key: "truces", label: labels.truces, better: "high", raw: (c) => c.nonAggression.length, node: (c) => count(c.nonAggression.length) },
    { key: "wars", label: labels.wars, better: "low", raw: (c) => c.wars.length, node: (c) => count(c.wars.length) },
    { key: "protects", label: labels.protects, better: "high", raw: (c) => c.protects.length, node: (c) => count(c.protects.length) },
    { key: "unrest", label: labels.unrest, better: "low", raw: (c) => c.unrest, node: (c) => count(c.unrest) },
  ];

  const bestIndex = (row: Row): number => {
    if (!row.raw || !row.better) return -1;
    let best = -1;
    let bestValue: number | null = null;
    countries.forEach((c, i) => {
      const v = row.raw?.(c) ?? null;
      if (v === null || !Number.isFinite(v)) return;
      if (bestValue === null || (row.better === "high" ? v > bestValue : v < bestValue)) { bestValue = v; best = i; }
    });
    return best;
  };

  return (
    <div className="tablewrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{labels.metric}</th>
            {countries.map((c) => <th scope="col" key={c.id}><CountryBadge id={c.id} d={d} /></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const best = bestIndex(row);
            return (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {countries.map((c, i) => (
                  <td key={c.id} className="num" data-label={c.name}>
                    {row.node(c)}
                    {best === i ? <> <span className="badge" data-tone="good">{labels.best}</span></> : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const [snapshot, locale] = await Promise.all([getCountriesSnapshot(), getLocale()]);
  const m = STATS[locale].compare;
  const d = await getDisplay();
  const all = snapshot ? Object.values(snapshot.countries) : [];
  const byName = [...all].sort((a, b) => a.name.localeCompare(b.name));
  const topByDamage = [...all].sort((a, b) => Number(b.damage ?? 0) - Number(a.damage ?? 0)).slice(0, 3).map((c) => c.id);
  const picked = [param(sp, "a") ?? topByDamage[0], param(sp, "b") ?? topByDamage[1], param(sp, "c") ?? topByDamage[2]];
  const ids = [...new Set(picked.filter((x): x is string => !!x))].filter((id) => !!snapshot?.countries[id]).slice(0, 3);
  const chosen = ids.map((id) => snapshot?.countries[id]).filter((c): c is SnapCountry => !!c);

  const select = (name: string, label: string, value: string | undefined, allowEmpty = false) => (
    <label className="field" style={{ display: "grid", gap: "0.3rem" }}>
      <span className="muted" style={{ fontSize: "0.8rem" }}>{label}</span>
      <select name={name} defaultValue={value ?? ""} style={{ minBlockSize: "2.6rem" }}>
        {allowEmpty ? <option value="">{m.none}</option> : null}
        {byName.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="page-head"><h1><Icon name="flag" size={26} />{m.title}</h1></div>
      <p style={{ color: "#8b97b3", margin: "-0.3rem 0 1.2rem", maxInlineSize: "62rem" }}>{m.intro}</p>
      {!snapshot ? (
        <p className="banner" role="status">{m.loading}</p>
      ) : (
        <>
          <form method="get" className="filterbar" style={{ alignItems: "end" }}>
            {select("a", m.a, ids[0])}
            {select("b", m.b, ids[1])}
            {select("c", m.c, ids[2], true)}
            <button type="submit" className="btn">{m.compare}</button>
          </form>
          {chosen.length < 2 ? <p className="banner" role="status">{m.pickTwo}</p> : <CompareTable countries={chosen} d={d} labels={m} />}
          <p className="provenance">
            {m.snapshot} <time dateTime={snapshot.generatedAt}>{formatDateTime(snapshot.generatedAt, d.nl, "UTC") ?? snapshot.generatedAt}</time>
          </p>
        </>
      )}
    </>
  );
}
