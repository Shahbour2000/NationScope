import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Provenance } from "@/components/Provenance";
import { countryTabs } from "@/features/countries/tabs";
import { SubHead } from "@/features/countries/SubHead";
import { CountryBadge, RegionLink } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { getLocale, getMessages } from "@/i18n";
import { ApiError } from "@/lib/api/errors";
import { getCountryUnits } from "@/lib/data/units";
import { getCountrySummary } from "@/lib/data/world";
import { parseRows } from "@/lib/domain/parse";
import { battleSchema } from "@/lib/domain/world";
import { humanizeCode } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Damage a battle has recorded in its current round, as a number. Non-numeric values are treated as unknown, never as zero. */
const roundDamage = (a: string | null | undefined, b: string | null | undefined): number | null => {
  const num = (v: string | null | undefined) => (v && /^\d+$/.test(v) ? Number(v) : null);
  const x = num(a), y = num(b);
  if (x === null && y === null) return null;
  return (x ?? 0) + (y ?? 0);
};

/**
 * Wall of Fame: the country's records, built only from what the API actually returns - the development history it
 * reports, the battles it reports and the military units it lists. Nothing here is estimated.
 */
export default async function WallOfFamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = getMessages(await getLocale());
  const c = m.countryProfile, s = m.spy;
  let res;
  try { res = await getCountrySummary(id); } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  if (!res.summary) return <ApiErrorState error={new ApiError("validation", "Unexpected response")} retryLabel={m.common.retry} />;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const compact = new Intl.NumberFormat(d.nl, { notation: "compact", maximumFractionDigits: 1 });
  const p = res.summary.profile;
  const units = await getCountryUnits(id).catch(() => null);
  const tabs = countryTabs(id, m, "wall-of-fame");
  const battles = parseRows(res.summary.battles, battleSchema).rows;

  const history = p.developmentHistory ?? [];
  const peakDev = history.length ? Math.max(...history.map((h) => h.development)) : null;
  let bestDay: { dayKey: string; gain: number } | null = null;
  for (let i = 1; i < history.length; i++) {
    const gain = history[i]!.development - history[i - 1]!.development;
    if (gain > 0 && (!bestDay || gain > bestDay.gain)) bestDay = { dayKey: history[i]!.dayKey, gain };
  }
  const peakCitizens = history.reduce<number | null>((a, h) => (h.activeCitizens != null && (a === null || h.activeCitizens > a) ? h.activeCitizens : a), null);
  const peakRegions = history.reduce<number | null>((a, h) => (h.regionCount != null && (a === null || h.regionCount > a) ? h.regionCount : a), null);

  const topBattles = battles
    .map((b) => ({ b, dmg: roundDamage(b.round?.attackerDamage, b.round?.defenderDamage) }))
    .filter((x): x is { b: typeof battles[number]; dmg: number } => x.dmg !== null)
    .sort((a, b) => b.dmg - a.dmg)
    .slice(0, 10);

  const topUnits = (units?.units ?? [])
    .filter((u) => u.damage !== null)
    .sort((a, b) => (BigInt(b.damage!) > BigInt(a.damage!) ? 1 : -1))
    .slice(0, 10);

  const records: { label: string; value: string | null; note?: string | null }[] = [
    { label: c.development, value: p.development != null ? nf.format(p.development) : null },
    { label: s.peak, value: peakDev != null ? nf.format(peakDev) : null, note: c.development },
    { label: c.bestDay, value: bestDay ? nf.format(bestDay.gain) : null, note: bestDay?.dayKey ?? null },
    { label: c.peakCitizens, value: peakCitizens != null ? nf.format(peakCitizens) : null },
    { label: c.peakRegions, value: peakRegions != null ? nf.format(peakRegions) : null },
    { label: c.regions, value: nf.format((p.controlledRegions ?? []).length) },
    { label: c.citizens, value: p.citizens?.total != null ? nf.format(p.citizens.total) : null },
  ];

  return (
    <>
      <SubHead id={id} title={c.wallOfFame} tabs={tabs} d={d} />

      <section className="scard" aria-label={c.records} style={{ marginBlockStart: "1rem" }}>
        <h2 className="scard-h"><span><Icon name="trophy" size={14} />{c.records}</span><small>{records.length}</small></h2>
        {history.length === 0 ? <p className="empty-mini">{c.noRecords}</p> : (
          <div className="tilegrid">
            {records.map((r) => (
              <div className="stat2" key={r.label}>
                <span className="kpi-body">
                  <span className="kpi-label">{r.label}</span>
                  <span className="kpi-val">{r.value ?? "—"}</span>
                  {r.note ? <small style={{ color: "var(--dim-2)", fontSize: 11 }}>{r.note}</small> : null}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="scard" aria-label={c.topBattles} style={{ marginBlockStart: "1rem" }}>
        <h2 className="scard-h"><span><Icon name="battle" size={14} />{c.topBattles}</span><small>{topBattles.length} / {battles.length}</small></h2>
        {topBattles.length === 0 ? <p className="empty-mini">{c.noBattles}</p> : (
          <div className="table-scroll">
            <table className="dtable">
              <thead><tr><th>{s.rank}</th><th>{s.match}</th><th>{c.regions}</th><th className="num">{s.damage}</th><th className="num">{s.status}</th></tr></thead>
              <tbody>
                {topBattles.map((x, i) => (
                  <tr key={x.b.id}>
                    <td className="rank" data-rank={i + 1}>{i + 1}</td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                        <CountryBadge id={x.b.attackerCountryId} d={d} /><span style={{ color: "var(--dim-2)", fontSize: 11 }}>{m.warsPage.versus}</span><CountryBadge id={x.b.defenderCountryId} d={d} />
                      </span>
                    </td>
                    <td>{x.b.regionId ? <RegionLink id={x.b.regionId} d={d} /> : "—"}</td>
                    <td className="num"><b title={nf.format(x.dmg)}>{compact.format(x.dmg)}</b></td>
                    <td className="num">{humanizeCode(x.b.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="scard" aria-label={c.topUnits} style={{ marginBlockStart: "1rem" }}>
        <h2 className="scard-h"><span><Icon name="unit" size={14} />{c.topUnits}</span><small>{topUnits.length}</small></h2>
        {topUnits.length === 0 ? <p className="empty-mini">{c.noItems}</p> : (
          <div className="table-scroll">
            <table className="dtable">
              <thead><tr><th>{s.rank}</th><th>{c.units}</th><th className="num">{c.members}</th><th className="num">{s.damage}</th></tr></thead>
              <tbody>
                {topUnits.map((x, i) => (
                  <tr key={x.id}>
                    <td className="rank" data-rank={i + 1}>{i + 1}</td>
                    <td>
                      <span className="who">
                        <RemoteImage src={x.logoSrc} size={26} cls="" fallback={<span className="img-fallback" aria-hidden="true">{x.name.slice(0, 1).toUpperCase()}</span>} />
                        <b dir="auto">{x.name}</b>
                      </span>
                    </td>
                    <td className="num">{x.members != null ? nf.format(x.members) : "—"}</td>
                    <td className="num"><b>{x.damage ? compact.format(Number(x.damage)) : "—"}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Provenance meta={res.meta} m={m} />
    </>
  );
}
