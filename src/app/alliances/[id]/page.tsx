import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Provenance } from "@/components/Provenance";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Tabs } from "@/components/Tabs";
import { BuildMixSkeleton, OrgBuildMix } from "@/features/builds/BuildMix";
import { allianceAggregate } from "@/features/economy/analytics";
import { countryName } from "@/features/entities/display";
import { getDisplay } from "@/features/entities/display.server";
import { Flag, StatusBadge } from "@/features/entities/entities";
import { PinButton } from "@/features/pins/PinButton";
import { getLocale, getMessages } from "@/i18n";
import { getAlliances, getCountries, getWars } from "@/lib/data/world";

export const dynamic = "force-dynamic";
const safe = (v: string) => /^[A-Za-z0-9_-]{1,80}$/.test(v);

/** Built from the alliance list + country list + wars list (3 cached requests); the per-alliance endpoint's shape has not been captured yet. */
export default async function AllianceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = getMessages(await getLocale());
  const a = m.alliancesPage;
  let all, countries, wars;
  try { [all, countries, wars] = await Promise.all([getAlliances(), getCountries(), getWars()]); } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  const alliance = all.rows.find((x) => x.id === id);
  if (!alliance) notFound();
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const agg = allianceAggregate(alliance, countries.countries, wars.rows);
  const base = `/alliances/${encodeURIComponent(id)}`;
  const tabs = [{ href: base, label: m.explorer.overviewTab, current: true }, { href: `${base}/laws`, label: a.laws, current: false }];
  const members = [...agg.members].sort((x, y) => (y.development ?? 0) - (x.development ?? 0));
  const totalDev = members.reduce((n, c) => n + (c.development ?? 0), 0);
  return (
    <>
      <ProfileHeader
        d={d}
        crumbs={[{ href: "/alliances", label: a.title }, { href: base, label: alliance.name }]}
        kicker={a.title}
        meta={alliance.status ? <StatusBadge value={alliance.status} d={d} /> : null}
        image={<span className="phead-placeholder" aria-hidden="true"><Icon name="shield" size={38} /></span>}
        title={alliance.name}
        owner={alliance.leaderCountryId ? <>{a.leader}: {safe(alliance.leaderCountryId) ? <Link href={`/countries/${encodeURIComponent(alliance.leaderCountryId)}`}><Flag id={alliance.leaderCountryId} d={d} />{countryName(alliance.leaderCountryId, d.dir)}</Link> : <><Flag id={alliance.leaderCountryId} d={d} />{countryName(alliance.leaderCountryId, d.dir)}</>}</> : undefined}
        actions={<PinButton labels={m.pins} target={{ type: "alliance", id: alliance.id, name: alliance.name, image: null, href: base }} />}
        infoLabel={m.pagesUi.head.information}
        wideInfo
        stats={[
          { label: m.countriesPage.citizens, value: nf.format(agg.citizens) },
          { label: a.development, value: alliance.development == null ? null : nf.format(alliance.development), tone: "sec" },
          { label: a.share, value: alliance.sharePercent == null ? null : `${nf.format(alliance.sharePercent)}%` },
          { label: a.members, value: nf.format(members.length) },
          { label: a.regions, value: nf.format(agg.regions) },
          { label: a.activeWarsHead, value: nf.format(agg.activeWars.length), tone: agg.activeWars.length > 0 ? "bad" : undefined },
          { label: a.damageBonus, value: alliance.damageBonusPercent == null ? null : `+${nf.format(alliance.damageBonusPercent)}%` },
        ]}
        tabs={<Tabs items={tabs} label={alliance.name} />}
      />

      <div className="scols" data-2>
        <div className="ucol">
          {/* Development is the alliance's headline figure: it is what the damage bonus and the world share are read from. */}
          <section className="scard" aria-label={a.development}>
            <h2 className="scard-h"><span>{a.development}</span>{alliance.sharePercent != null ? <small>{nf.format(alliance.sharePercent)}% {a.share}</small> : null}</h2>
            <p className="sec-note">{m.sectionNotes.allianceDevelopment}</p>
            <div className="spy-bn">{alliance.development == null ? "—" : nf.format(alliance.development)}</div>
            <dl className="kvg" style={{ marginBlockStart: "0.7rem" }}>
              {alliance.damageBonusPercent != null ? <div><dt>{a.damageBonus}</dt><dd style={{ color: "#f5c542" }}>+{nf.format(alliance.damageBonusPercent)}%</dd></div> : null}
              <div><dt>{a.memberCountries}</dt><dd>{nf.format(members.length)}</dd></div>
              <div><dt>{a.leader}</dt><dd>{alliance.leaderCountryId && safe(alliance.leaderCountryId) ? <Link href={`/countries/${encodeURIComponent(alliance.leaderCountryId)}`}>{countryName(alliance.leaderCountryId, d.dir)}</Link> : alliance.leaderCountryId ? countryName(alliance.leaderCountryId, d.dir) : "—"}</dd></div>
              {alliance.createdAt && !Number.isNaN(Date.parse(alliance.createdAt)) ? <div><dt>{a.created}</dt><dd>{new Date(alliance.createdAt).toLocaleDateString(d.nl)}</dd></div> : null}
            </dl>
          </section>

          <section className="scard" aria-label={m.builds.title}>
            <h2 className="scard-h"><span>{m.builds.title}</span></h2>
            <p className="sec-note">{m.sectionNotes.allianceBuilds}</p>
            <Suspense fallback={<BuildMixSkeleton m={m.builds} nl={d.nl} />}><OrgBuildMix countryIds={agg.members.map((c) => c.id)} m={m.builds} nl={d.nl} link={{ entity: "alliance", id }} /></Suspense>
          </section>
        </div>

        <div className="ucol">
          {/* Combined member statistics: every figure is the sum of the member countries' own reported values. */}
          <section className="scard" aria-label={a.aggregate}>
            <h2 className="scard-h"><span>{a.aggregate}</span></h2>
            <p className="sec-note">{m.sectionNotes.allianceAggregate}</p>
            <div className="tilegrid">
              <div className="stat2"><span className="kpi-body"><span className="kpi-label">{a.memberCountries}</span><span className="kpi-val">{nf.format(members.length)}</span></span></div>
              <div className="stat2"><span className="kpi-body"><span className="kpi-label">{m.countriesPage.citizens}</span><span className="kpi-val">{nf.format(agg.citizens)}</span></span></div>
              <div className="stat2"><span className="kpi-body"><span className="kpi-label">{a.regions}</span><span className="kpi-val">{nf.format(agg.regions)}</span></span></div>
              {alliance.development != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{a.development}</span><span className="kpi-val">{nf.format(alliance.development)}</span></span></div> : null}
              {alliance.sharePercent != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{a.share}</span><span className="kpi-val">{nf.format(alliance.sharePercent)}%</span></span></div> : null}
              {alliance.damageBonusPercent != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{a.damageBonus}</span><span className="kpi-val" style={{ color: "#f5c542" }}>+{nf.format(alliance.damageBonusPercent)}%</span></span></div> : null}
            </div>
            <p className="hint">{a.calculatedNote}</p>
          </section>

          <section className="scard" aria-label={a.activeWars}>
            <h2 className="scard-h"><span><Icon name="battle" size={14} />{a.activeWars}</span><small>{nf.format(agg.activeWars.length)}</small></h2>
            <p className="sec-note">{m.sectionNotes.allianceWars}</p>
            {agg.activeWars.length === 0 ? <p className="empty-mini">{a.noWars}</p> : (
              <>
                <div className="table-scroll">
                  <table className="dtable battles">
                    <thead><tr><th>{m.spy.match}</th><th className="num">{m.warsPage.declared}</th><th className="num">{m.warsPage.battles} ({m.warsPage.active} / {m.warsPage.finished})</th></tr></thead>
                    <tbody>
                      {agg.activeWars.slice(0, 10).map((w) => (
                        <tr key={w.id}>
                          <td>
                            <Link href={`/wars/${encodeURIComponent(w.id)}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                              <Flag id={w.countryA} d={d} />{countryName(w.countryA, d.dir)}
                              <span style={{ color: "var(--dim-2)", fontSize: 11 }}>{m.warsPage.versus}</span>
                              <Flag id={w.countryB} d={d} />{countryName(w.countryB, d.dir)}
                            </Link>
                          </td>
                          <td className="num">{w.declaredAt ? new Date(w.declaredAt).toLocaleDateString(d.nl) : "—"}</td>
                          <td className="num">{w.activeBattles != null || w.finishedBattles != null ? `${nf.format(w.activeBattles ?? 0)} / ${nf.format(w.finishedBattles ?? 0)}` : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {agg.activeWars.length > 10 ? <p className="hint"><Link href="/wars">{m.countryProfile.viewAll} · {nf.format(agg.activeWars.length)}</Link></p> : null}
              </>
            )}
          </section>
        </div>
      </div>

      <section className="scard" style={{ marginBlockStart: "1.1rem" }} aria-label={a.memberCountries}>
        <h2 className="scard-h"><span><Icon name="flag" size={14} />{a.memberCountries}</span><small>{nf.format(members.length)}</small></h2>
        <p className="sec-note">{m.sectionNotes.allianceMembers}</p>
        <div className="table-scroll">
          <table className="dtable">
            <thead><tr><th>{m.spy.rank}</th><th>{a.memberCountries}</th><th className="num">{a.development}</th><th>{a.share}</th><th className="num">{m.countriesPage.citizens}</th></tr></thead>
            <tbody>
              {members.map((c, i) => (
                <tr key={c.id}>
                  <td className="rank" data-rank={i + 1}>{i + 1}</td>
                  <td>
                    <span className="who">
                      <Flag id={c.id} d={d} />
                      {safe(c.id) ? <Link href={`/countries/${encodeURIComponent(c.id)}`} dir="auto">{countryName(c.id, d.dir)}</Link> : countryName(c.id, d.dir)}
                      {c.id === alliance.leaderCountryId ? <span className="spill" data-tone="sec">{a.leader}</span> : null}
                    </span>
                  </td>
                  <td className="num"><b>{c.development == null ? "—" : nf.format(c.development)}</b></td>
                  <td><span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${totalDev > 0 ? ((c.development ?? 0) / totalDev) * 100 : 0}%` }} /></span></td>
                  <td className="num">{c.citizens == null ? "—" : `${nf.format(c.activeCitizens ?? 0)} / ${nf.format(c.citizens)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {agg.unresolved.length > 0 && <p className="hint">{a.unresolved}: {agg.unresolved.length}</p>}
      </section>
      <Provenance meta={all.meta} m={m} />
    </>
  );
}
