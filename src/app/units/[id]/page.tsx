import Link from "next/link";
import { Suspense } from "react";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Tabs } from "@/components/Tabs";
import { Provenance } from "@/components/Provenance";
import { StateMessage } from "@/components/StateMessage";
import { CountryBadge, Flag, Money, RegionLink, StatusBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { countryName, type Display } from "@/features/entities/display";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { PinButton } from "@/features/pins/PinButton";
import { summarizeMembers } from "@/features/units/profile";
import { UnitMembers, type MemberRow } from "@/features/units/UnitMembers";
import { getLocale, getMessages } from "@/i18n";
import type { Messages } from "@/i18n/messages";
import { loadBuilds, type BuildLoad } from "@/lib/data/players";
import { getUnitDetail } from "@/lib/data/units";
import { DamageBlock } from "@/features/damage/DamageBlock";
import { damageSeries } from "@/features/damage/series";
import type { UnitProfile } from "@/lib/domain/unit-detail";
import { formatDuration, humanizeCode } from "@/lib/format";

export const dynamic = "force-dynamic";
const skeleton = (h: string) => <div className="skeleton" style={{ blockSize: h }} />;

async function UnitMembersSection({ unit, load, m, d, build }: { unit: UnitProfile; load: Promise<BuildLoad>; m: Messages; d: Display; build: string | null }) {
  const l = await load;
  const now = Date.now();
  const members = build ? unit.members.filter((x) => (l.results.get(x.id)?.kind ?? null) === build) : unit.members;
  const rows: MemberRow[] = members.map((x) => {
    const ms = x.lastActiveAt ? now - Date.parse(x.lastActiveAt) : NaN;
    const info = l.info.get(x.id);
    const stim = info?.stimulant ?? null;
    const left = stim?.endsAt ? Date.parse(stim.endsAt) - now : null;
    return {
      ...x,
      build: l.results.get(x.id)?.kind ?? null,
      agoText: Number.isFinite(ms) ? (ms < 60_000 ? m.unitPage.justNow : m.unitPage.ago.replace("{t}", formatDuration(ms, d.m.time))) : null,
      buffKnown: info !== undefined,
      buff: stim ? {
        kind: stim.percent >= 0 ? "buff" : "debuff",
        text: left !== null && left > 0 ? formatDuration(left, d.m.time) : "—",
        label: `${stim.percent >= 0 ? m.unitPage.buffOne : m.unitPage.debuffOne} ${stim.percent > 0 ? "+" : ""}${stim.percent}%`,
      } : null,
    };
  });
  return rows.length === 0 ? <p className="empty-mini">{m.unitPage.noMembers}</p> : <><UnitMembers rows={rows} d={d} m={m.unitPage} b={m.builds} /><p className="hint">{m.unitPage.buffNote}</p></>;
}

export default async function UnitProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; build?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab === "members" || sp.build ? "members" : "overview";
  const buildFilter = sp.build === "war" || sp.build === "eco" || sp.build === "hybrid" ? sp.build : null;
  const m = getMessages(await getLocale());
  const u = m.unitPage;
  const s = m.spy;
  let res;
  try { res = await getUnitDetail(id); } catch (e) { return <><h1>{m.nav.units}</h1><ApiErrorState error={e} retryLabel={m.common.retry} /></>; }
  if (!res.unit) return <StateMessage tone="empty" title={u.notFound} detail={id} />;
  const unit = res.unit;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const compact = new Intl.NumberFormat(d.nl, { notation: "compact", maximumFractionDigits: 1 });
  const sum = summarizeMembers(unit.members);
  const owner = unit.members.find((x) => x.id === unit.ownerId);
  const load = loadBuilds(unit.members.map((x) => x.id), { maxFetch: 30 });
  // The same promise the roster and build mix await: resolved here too so the header can count buffs and debuffs.
  const census = await load;
  const stimOf = (pid: string) => census.info.get(pid)?.stimulant ?? null;
  const buffCount = unit.members.filter((x) => (stimOf(x.id)?.percent ?? 0) > 0).length;
  const debuffCount = unit.members.filter((x) => (stimOf(x.id)?.percent ?? 0) < 0).length;
  const buffKnown = unit.members.filter((x) => census.info.has(x.id)).length;
  const kinds = unit.members.map((x) => census.results.get(x.id)?.kind ?? null);
  const warCount = kinds.filter((k) => k === "war").length;
  const ecoCount = kinds.filter((k) => k === "eco").length;
  const hybridCount = kinds.filter((k) => k === "hybrid").length;
  const roleOf = (r: string) => (r === "owner" ? u.role.owner : r === "commander" ? u.role.commander : u.role.member);
  const JOIN: Record<string, string> = { open: u.join.open, application: u.join.application };
  const ranked = [...unit.members].filter((x) => x.weeklyDamage !== null).sort((a, b) => (BigInt(b.weeklyDamage!) > BigInt(a.weeklyDamage!) ? 1 : -1));
  // The full ranking on the right orders by lifetime damage: the left column already ranks this week.
  const byLifetime = [...unit.members]
    .filter((x) => x.totalDamage !== null && /^\d+$/.test(x.totalDamage))
    .sort((a, b) => (BigInt(b.totalDamage!) > BigInt(a.totalDamage!) ? 1 : -1));
  const top = ranked.slice(0, 5);
  const topMax = Number(ranked[0]?.weeklyDamage ?? 0);
  const weekTotal = ranked.reduce((a, x) => a + Number(x.weeklyDamage), 0);
  const avgMember = ranked.length ? Math.round(weekTotal / ranked.length) : null;
  const withDamage = ranked.filter((x) => Number(x.weeklyDamage) > 0).length;
  // The band edges are labels on real counts: every member lands in exactly one band, by the damage they dealt this week.
  const bandEdges = [0, 100_000, 1_000_000, 5_000_000, 20_000_000];
  const bands = bandEdges.map((edge, i) => ({
    edge,
    top: bandEdges[i + 1] ?? null,
    count: ranked.filter((x) => {
      const v = Number(x.weeklyDamage);
      return v >= edge && (bandEdges[i + 1] == null || v < bandEdges[i + 1]!);
    }).length,
  }));
  const bandMax = Math.max(1, ...bands.map((b) => b.count));
  const byCountry = new Map<string, number>();
  for (const x of unit.members) if (x.countryId) byCountry.set(x.countryId, (byCountry.get(x.countryId) ?? 0) + 1);
  const countries = [...byCountry.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const base = `/units/${encodeURIComponent(unit.id)}`;

  const weeklyDamage = unit.stats?.weeklyDamage ?? null;
  const totalDamage = unit.stats?.totalDamage ?? null;
  const tournamentWins = unit.stats?.tournamentWins ?? null;
  // Damage: every figure and every bar comes from the game's own unit damage board, read per period and per archived day.
  const damage = await damageSeries("muDamage", unit.id, d.nl);
  const pctOf = (v: number, max: number) => (max > 0 ? Math.min(100, Math.max(2, (v / max) * 100)) : 0);

  return (
    <div className="spy" data-sec="unit">
      <ProfileHeader
        d={d}
        crumbs={[{ href: "/units", label: m.nav.units }, { href: base, label: unit.name }]}
        countryId={unit.countryId}
        meta={<>
          {unit.regionId ? <RegionLink id={unit.regionId} d={d} /> : null}
          {unit.status ? <StatusBadge value={unit.status} d={d} /> : null}
          {unit.joinPolicy ? <span className="spill">{JOIN[unit.joinPolicy] ?? unit.joinPolicy}</span> : null}
        </>}
        image={<RemoteImage src={unit.logoSrc} size={56} cls="" fallback={<span aria-hidden="true"><Icon name="unit" size={26} /></span>} />}
        title={unit.name}
        owner={owner ? <>{owner.avatar ? <RemoteImage src={owner.avatar} size={18} cls="nm-img" fallback={<Icon name="user" size={12} />} /> : <Icon name="user" size={12} />}<Link href={`/players/${encodeURIComponent(owner.id)}`} title={owner.name}>{owner.name}</Link><span>· {roleOf(owner.role)}</span></> : undefined}
        mini={[
          ...(unit.hq.level !== null ? [{ icon: "hq" as const, value: unit.hq.level, title: u.hq }] : []),
          ...(unit.dorm.level !== null ? [{ icon: "dorm" as const, value: unit.dorm.level, title: u.dorm }] : []),
        ]}
        actions={<PinButton labels={m.pins} target={{ type: "unit", id: unit.id, name: unit.name, image: unit.logoSrc, href: base }} />}
        infoLabel={m.pagesUi.head.information}
        stats={[
          { label: u.members, value: <>{sum.count}{unit.capacity !== null ? <> / {unit.capacity}</> : null}</>, tone: "sec" },
          { label: s.online, value: sum.onlineKnown > 0 ? sum.online : null, tone: sum.online > 0 ? "good" : undefined, icon: "online" },
          { label: m.builds.eco, value: ecoCount, href: `${base}?tab=members&build=eco`, icon: "eco", tone: "eco", row: 2 },
          { label: m.builds.war, value: warCount, href: `${base}?tab=members&build=war`, icon: "war", tone: "war", row: 2 },
          { label: m.builds.hybrid, value: hybridCount, href: `${base}?tab=members&build=hybrid`, icon: "hybrid", tone: "hybrid", row: 2 },
          { label: u.buffs, value: buffKnown === 0 ? null : buffCount, tone: buffCount > 0 ? "good" : undefined, icon: "buff", row: 2 },
          { label: u.debuffs, value: buffKnown === 0 ? null : debuffCount, tone: debuffCount > 0 ? "bad" : undefined, icon: "debuff", row: 2 },
        ]}
        tabs={<Tabs label={u.overview} items={[
          { href: base, label: u.overview, current: tab === "overview" },
          { href: `${base}?tab=members`, label: u.members, count: sum.count, current: tab === "members" },
        ]} />}
      />

      {tab === "members" ? (
        <section className="scard" aria-labelledby="members-h">
          <h2 className="scard-h" id="members-h">
            <span><Icon name="users" size={14} />{u.members}{buildFilter ? <span className="spill" data-tone="sec">{buildFilter === "war" ? m.builds.war : buildFilter === "eco" ? m.builds.eco : m.builds.hybrid}</span> : null}</span>
            {buildFilter ? <Link href={`${base}?tab=members`}>{u.clearFilter}</Link> : <small>{sum.count}</small>}
          </h2>
          <p className="sec-note">{m.sectionNotes.unitMembers}</p>
          <Suspense fallback={skeleton("14rem")}><UnitMembersSection unit={unit} load={load} m={m} d={d} build={buildFilter} /></Suspense>
        </section>
      ) : (
        <>
          <div className="scols" data-2>
            <div className="ucol">
              {/* The damage block, in the same shape as the country page: today against the best unit today. */}
              <section className="scard" aria-label={m.damageBlock.heading}>
                <h2 className="scard-h"><span><Icon name="war" size={14} />{m.damageBlock.heading}</span></h2>
                <p className="sec-note">{m.damageBlock.noteUnit}</p>
                {damage ? (
                  <DamageBlock
                    embedded
                    today={damage.today}
                    week={damage.week}
                    month={damage.month}
                    all={totalDamage !== null ? Number(totalDamage) : null}
                    days={damage.days}
                    format={(v) => compact.format(v)}
                    labels={{ heading: m.damageBlock.heading, figure: m.damageBlock.figure, week: m.damageBlock.week, month: m.damageBlock.month, all: m.damageBlock.all, weekNote: m.damageBlock.weekNote, note: m.damageBlock.noteUnit, date: m.damageBlock.date, damage: m.damageBlock.damage, ofWeek: m.damageBlock.ofWeek, notYet: m.damageBlock.notYet }}
                  />
                ) : <p className="empty-mini">{u.notProvided}</p>}
                <dl className="kvg" style={{ marginBlockStart: "0.7rem" }}>
                  <div><dt>{s.weekly}</dt><dd>{weeklyDamage !== null ? compact.format(Number(weeklyDamage)) : "—"}</dd></div>
                  <div><dt>{s.avgPerMember}</dt><dd>{avgMember == null ? "—" : nf.format(avgMember)}</dd></div>
                  <div><dt>{s.active}</dt><dd>{withDamage} / {sum.count}</dd></div>
                  <div><dt>{u.lifetime}</dt><dd>{totalDamage !== null ? compact.format(Number(totalDamage)) : "—"}</dd></div>
                  <div><dt>{u.tournaments}</dt><dd>{unit.tournaments.length}{tournamentWins !== null ? <> · {tournamentWins} {u.wins}</> : null}</dd></div>
                </dl>
              </section>

              {/* Damage by day -> weekly damage per member, as a table. */}
              <section className="scard" aria-label={u.topWeekly}>
                <h2 className="scard-h"><span>{u.topWeekly}</span><small>{top.length} / {sum.count}</small></h2>
                <p className="sec-note">{m.sectionNotes.unitTopWeekly}</p>
                {top.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                  <div className="table-scroll">
                    <table className="dtable">
                      <thead><tr><th>{u.rank}</th><th>{u.player}</th><th className="num">{s.weekly}</th><th className="num">{s.lifetime}</th></tr></thead>
                      <tbody>
                        {top.map((x, i) => (
                          <tr key={x.id}>
                            <td className="rank" data-rank={i + 1}>{i + 1}</td>
                            <td>
                              <span className="who">
                                <RemoteImage src={x.avatar} size={26} round fallback={<span className="img-fallback">{x.name.slice(0, 2).toUpperCase()}</span>} />
                                <Link href={`/players/${encodeURIComponent(x.id)}`} title={x.name} dir="auto">{x.name}</Link>
                                {x.countryId ? <Link href={`/countries/${encodeURIComponent(x.countryId)}`} aria-label={countryName(x.countryId, d.dir)}><Flag id={x.countryId} d={d} /></Link> : null}
                              </span>
                            </td>
                            <td className="num"><b className="dmg-fig">{x.weeklyDamage ? <><Icon name="war" size={12} />{compact.format(Number(x.weeklyDamage))}</> : "—"}</b></td>
                            <td className="num" style={{ color: "var(--dim)" }}>{x.totalDamage ? compact.format(Number(x.totalDamage)) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="hint">{u.calc}</p>
                {ranked.length > 0 ? (
                  <>
                    <p className="sec-note" style={{ marginBlockStart: "0.8rem" }}>{m.sectionNotes.unitBands}</p>
                    <div className="bandbars" aria-hidden="true">
                      {bands.map((b) => (
                        <div key={b.edge}>
                          <b>{b.count}</b>
                          <i style={{ blockSize: `${Math.max(2, Math.round((b.count / bandMax) * 64))}px` }} />
                        </div>
                      ))}
                    </div>
                    <div className="bandbars-x" aria-hidden="true">
                      {bands.map((b, i) => <span key={b.edge}>{i === bands.length - 1 ? `${compact.format(b.edge)}+` : compact.format(b.edge)}</span>)}
                    </div>
                  </>
                ) : null}
              </section>

            </div>

            <div className="ucol ucol-fill">
              {/* Damage tiles. */}
              <section className="scard" aria-label={s.damage}>
                <h2 className="scard-h"><span>{s.damage}</span></h2>
                <div className="tilegrid">
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label">{s.weekly}</span><span className="kpi-val">{weeklyDamage !== null ? compact.format(Number(weeklyDamage)) : "—"}</span></span></div>
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label">{s.lifetime}</span><span className="kpi-val">{totalDamage !== null ? compact.format(Number(totalDamage)) : "—"}</span></span></div>
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label">{u.wins}</span><span className="kpi-val">{tournamentWins ?? "—"}</span></span></div>
                </div>
              </section>

              {/* Members tiles: presence and buff state. */}
              <section className="scard" aria-label={u.members}>
                <h2 className="scard-h"><span>{u.members}</span><small>{sum.count}{unit.capacity !== null ? ` / ${unit.capacity}` : ""}</small></h2>
                <div className="tilegrid">
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label">{s.online}</span><span className="kpi-val">{sum.onlineKnown > 0 ? sum.online : "—"}</span></span></div>
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label"><Icon name="buff" size={13} /> {u.buffs}</span><span className="kpi-val">{buffKnown === 0 ? "—" : buffCount}</span></span></div>
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label"><Icon name="debuff" size={13} /> {u.debuffs}</span><span className="kpi-val">{buffKnown === 0 ? "—" : debuffCount}</span></span></div>
                </div>
              </section>

              {/* Today's targets -> members by country, as a table. */}
              <section className="scard" aria-label={u.byCountry}>
                <h2 className="scard-h"><span>{u.byCountry}</span><small>{byCountry.size}</small></h2>
                <p className="sec-note">{m.sectionNotes.unitByCountry}</p>
                {countries.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                  <table className="dtable">
                    <thead><tr><th>{u.rank}</th><th>{u.country}</th><th className="num">{u.members}</th><th className="num">{u.share}</th></tr></thead>
                    <tbody>
                      {countries.map(([cid, n], i) => (
                        <tr key={cid}>
                          <td className="rank" data-rank={i + 1}>{i + 1}</td>
                          <td><CountryBadge id={cid} d={d} /></td>
                          <td className="num"><b>{n}</b></td>
                          <td className="num">{Math.round((n / Math.max(1, sum.count)) * 100)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Every member by damage: this column had the room, so the full ranking lives here and scrolls inside it.
                  The left column keeps the top five, which stays a summary rather than the same list twice. */}
              <section className="scard scard-fill" aria-label={u.fullRanking}>
                <h2 className="scard-h"><span>{u.fullRanking}</span><small>{byLifetime.length} / {sum.count}</small></h2>
                <p className="sec-note">{m.sectionNotes.unitFullRanking}</p>
                {byLifetime.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                  <div className="table-scroll fill-scroll">
                    <table className="dtable fill-table">
                      <thead><tr><th>{u.rank}</th><th>{u.player}</th><th className="num">{s.lifetime}</th></tr></thead>
                      <tbody>
                        {byLifetime.map((x, i) => (
                          <tr key={x.id}>
                            <td className="rank" data-rank={i + 1}>{i + 1}</td>
                            <td>
                              <span className="who">
                                <RemoteImage src={x.avatar} size={24} round fallback={<span className="img-fallback">{x.name.slice(0, 2).toUpperCase()}</span>} />
                                <Link href={`/players/${encodeURIComponent(x.id)}`} title={x.name} dir="auto">{x.name}</Link>
                                {x.countryId ? <Link href={`/countries/${encodeURIComponent(x.countryId)}`} aria-label={countryName(x.countryId, d.dir)}><Flag id={x.countryId} d={d} /></Link> : null}
                              </span>
                            </td>
                            <td className="num"><b className="dmg-fig">{x.totalDamage ? <><Icon name="war" size={12} />{compact.format(Number(x.totalDamage))}</> : "—"}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>

            {/* Mercenary contracts -> our tournaments, as a table. */}
            <section className="scard">
              <h2 className="scard-h"><span><Icon name="trophy" size={14} />{u.tournaments}</span><small>{unit.tournaments.length}</small></h2>
              <p className="sec-note">{m.sectionNotes.unitTournaments}</p>
              {unit.tournaments.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                <div className="table-scroll">
                  <table className="dtable">
                    <thead><tr><th>{u.tournament}</th><th>{u.starts}</th><th className="num">{u.result}</th></tr></thead>
                    <tbody>
                      {unit.tournaments.map((t) => (
                        <tr key={t.id}>
                          <td dir="auto">{t.name ?? u.tournament}{t.seed !== null ? <span className="hint" style={{ marginInlineStart: "0.4rem" }}>#{t.seed}</span> : null}</td>
                          <td>{t.startsAt ? new Date(t.startsAt).toLocaleDateString(d.nl) : "—"}</td>
                          <td className="num">{t.won ? <b style={{ color: "var(--good)" }}>{u.winner}</b> : t.runnerUp ? <b>{u.runnerUp}</b> : t.result ? humanizeCode(t.result) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

          <section className="scard" style={{ marginBlockStart: "1.1rem" }}>
            <h2 className="scard-h"><span><Icon name="contract" size={14} />{u.details}</span><small>{unit.members.length}</small></h2>
            <dl className="kvg">
              {unit.createdAt ? <div><dt>{s.joined}</dt><dd>{new Date(unit.createdAt).toLocaleDateString(d.nl)}</dd></div> : null}
              <div><dt>{u.hq}</dt><dd>{unit.hq.level ?? "—"}{unit.hq.max !== null ? ` / ${unit.hq.max}` : ""}{unit.operations.hqStatus ? ` · ${humanizeCode(unit.operations.hqStatus)}` : ""}</dd></div>
              <div><dt>{u.dorm}</dt><dd>{unit.dorm.level ?? "—"}{unit.dorm.max !== null ? ` / ${unit.dorm.max}` : ""}</dd></div>
              {unit.operations.applications !== null ? <div><dt>{u.applications}</dt><dd>{nf.format(unit.operations.applications)}</dd></div> : null}
              {unit.operations.healthPerHelp !== null ? <div><dt>{u.healthPerHelp}</dt><dd>{nf.format(unit.operations.healthPerHelp)}</dd></div> : null}
              {unit.operations.helpCooldownHours !== null ? <div><dt>{u.helpCooldown}</dt><dd>{u.hours.replace("{n}", nf.format(unit.operations.helpCooldownHours))}</dd></div> : null}
              {unit.operations.moveCost !== null ? <div><dt>{u.moveCost}</dt><dd><Money value={unit.operations.moveCost} d={d} /></dd></div> : null}
              {unit.operations.nationalityChangeAt ? <div><dt>{u.nationalityChange}</dt><dd>{new Date(unit.operations.nationalityChangeAt).toLocaleDateString(d.nl)}</dd></div> : null}
              {unit.operations.refund ? <div><dt>{u.dissolution}</dt><dd>{unit.operations.refund.percent !== null ? `${nf.format(unit.operations.refund.percent)}%` : "—"}{unit.operations.refund.money !== null ? <> · <Money value={unit.operations.refund.money} d={d} /></> : null}{unit.operations.refund.steel !== null ? <> · {nf.format(unit.operations.refund.steel)} {u.steel}</> : null}</dd></div> : null}
              {unit.currency ? <div><dt>{u.currency}</dt><dd>{humanizeCode(unit.currency)}</dd></div> : null}
              {unit.revision !== null ? <div><dt>{u.revision}</dt><dd>{nf.format(unit.revision)}</dd></div> : null}
              {unit.skippedMembers > 0 ? <div><dt>{u.members}</dt><dd>{nf.format(unit.skippedMembers)} {u.notProvided}</dd></div> : null}
              {unit.description ? <div><dt>{u.overview}</dt><dd style={{ textAlign: "start", fontWeight: 400, color: "var(--dim)" }} dir="auto">{unit.description}</dd></div> : null}
            </dl>
          </section>
        </>
      )}

      <Provenance meta={res.meta} m={m} />
    </div>
  );
}
