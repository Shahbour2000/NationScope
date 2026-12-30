import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiErrorState } from "@/components/ApiErrorState";
import { DiscordButton } from "@/components/DiscordButton";
import { Icon } from "@/components/Icon";
import { AreaChart } from "@/components/AreaChart";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Provenance } from "@/components/Provenance";
import { Tabs } from "@/components/Tabs";
import { ApiError, isApiError } from "@/lib/api/errors";
import { summarizeBuilds } from "@/features/builds/classify";
import { getMixMembers } from "@/features/builds/members";
import { DamageBlock } from "@/features/damage/DamageBlock";
import { damageSeries } from "@/features/damage/series";
import { BarHistogram } from "@/components/BarHistogram";
import { RangeSwitch } from "@/features/countries/RangeSwitch";
import { leadershipHolders } from "@/features/government/roles";
import { PinButton } from "@/features/pins/PinButton";
import { flagSrc } from "@/lib/flags";
import { countryTabs } from "@/features/countries/tabs";
import { warDurationMs } from "@/features/economy/analytics";
import { CountryBadge, Dt, Flag, ItemChip, Money, PlayerChip, RegionLink, Source, StatusBadge } from "@/features/entities/entities";
import { countryName, regionName, term } from "@/features/entities/display";
import { getBattleRules } from "@/lib/data/world";
import { battleNamesFor } from "@/lib/data/battle-names";
import { getDisplay } from "@/features/entities/display.server";
import { loadBuilds } from "@/lib/data/players";
import { getLocale, getMessages } from "@/i18n";
import { getCountryCounts, getCountrySummary } from "@/lib/data/world";
import { peekCountryPresence } from "@/lib/data/country-presence";
import { PresenceRefresher } from "@/features/countries/PresenceRefresher";
import { parseRows } from "@/lib/domain/parse";
import { battleSchema } from "@/lib/domain/world";
import { formatDuration, humanizeCode, percent } from "@/lib/format";

export const dynamic = "force-dynamic";
const safe = (id: string) => /^[A-Za-z0-9_-]{1,80}$/.test(id);
// The API returns at most 14 days of history, so a longer window is the same slice of the same data.
const RANGES = [7, 14] as const;

export default async function CountryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ range?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const range = RANGES.includes(Number(sp.range) as 7 | 14) ? Number(sp.range) : 14;
  const m = getMessages(await getLocale());
  const s = m.spy;
  let res;
  try { res = await getCountrySummary(id); } catch (e) {
    if (isApiError(e) && e.kind === "http" && e.status === 404) notFound();
    return <ApiErrorState error={e} retryLabel={m.common.retry} />;
  }
  if (!res.summary) return <ApiErrorState error={new ApiError("validation", "Unexpected response")} retryLabel={m.common.retry} />;
  const { summary, meta } = res;
  const p = summary.profile;

  const regionNames: Record<string, string> = {};
  for (const r of p.coreRegions ?? []) regionNames[r.id] = r.name;
  for (const r of p.controlledRegions ?? []) regionNames[r.id] = r.name;
  const d = await getDisplay({ regionNames });
  const c = m.countryProfile;
  const nf = new Intl.NumberFormat(d.nl);
  const compact = new Intl.NumberFormat(d.nl, { notation: "compact", maximumFractionDigits: 1 });
  // The header's build counts: the same census the build mix block uses, so the two can never disagree. A country's
  // citizens are read through a capped census, so the coverage line under the figures says how many were classified.
  const mix = await getMixMembers("country", id).catch(() => null);
  const census = mix ? await loadBuilds(mix.ids, { maxFetch: 60, concurrency: 6 }).catch(() => null) : null;
  const buildCounts = mix && census ? summarizeBuilds(mix.ids, census.results) : null;
  const classified = buildCounts ? buildCounts.classified : 0;
  const mixTotal = buildCounts ? buildCounts.total : 0;
  const now = Date.now();

  const coreRegions = p.coreRegions ?? [];
  const controlled = p.controlledRegions ?? [];
  const coreHeld = coreRegions.filter((r) => !r.lost).length;
  const holders = leadershipHolders(p.government?.holders ?? []);
  const congress = (p.government?.holders ?? []).filter((h) => h.role === "congress").length;
  const battles = parseRows(summary.battles, battleSchema).rows;
  const full = (p.developmentHistory ?? []).map((h) => ({ label: h.dayKey, value: h.development, citizens: h.activeCitizens ?? null, regions: h.regionCount ?? null }));
  const hist = full.slice(-range);
  const devNow = p.development ?? (full.at(-1)?.value ?? null);
  const devStart = hist[0]?.value ?? null;
  const devDelta = devNow != null && devStart != null ? devNow - devStart : null;
  const devPct = devDelta != null && devStart ? (devDelta / devStart) * 100 : null;
  const devPeak = hist.length ? Math.max(...hist.map((h) => h.value)) : null;
  const devAvg = hist.length ? Math.round(hist.reduce((a, h) => a + h.value, 0) / hist.length) : null;
  // The API reports a few series per day; chart only the days it actually reported, so a gap is never drawn as a zero.
  const popSeries = hist.filter((h) => h.citizens != null);
  const regionSeries = hist.filter((h) => h.regions != null);
  const strip = hist.slice(-30);
  const active = p.citizens?.active ?? null;
  const total = p.citizens?.total ?? null;
  const taxTotal = [p.taxes?.income, p.taxes?.market, p.taxes?.selfWork, p.taxes?.production].reduce<number>((a, v) => a + (v ?? 0), 0);
  const regionDev = controlled.filter((r) => r.development != null);
  const avgRegionDev = regionDev.length ? Math.round(regionDev.reduce((a, r) => a + (r.development ?? 0), 0) / regionDev.length) : null;
  const resources = Object.entries(p.treasury?.resources ?? {}).sort((a, b) => b[1] - a[1]);
  const resourceMax = resources[0]?.[1] ?? 0;
  const activeWars = (p.wars ?? []).filter((w) => warDurationMs({ declaredAt: w.declaredAt, endedAt: null }, now) !== null).length;
  const wonBattles = battles.filter((b) => b.winner === p.id).length;
  const lostBattles = battles.filter((b) => b.winner && b.winner !== p.id).length;
  const liveBattles = battles.filter((b) => b.status === "active").length;
  const live = battles.filter((b) => b.status === "active");
  // The round's cap: the game rule the battle page already prints. Read once, and never invented when it is missing.
  const rules = live.length > 0 ? await getBattleRules().catch(() => ({ roundsToWin: null, pointsToWinRound: null })) : { roundsToWin: null, pointsToWinRound: null };
  // Names for the live battles shown below, in the page's language.
  const battleNames = await battleNamesFor(live, d.locale).catch(() => ({} as Record<string, string>));

  // Damage: every figure and every bar comes from the game's own damage board, read per period and per archived day.
  const damage = await damageSeries("countryDamage", p.id, d.nl);
  const damageAll = p.rankings?.countryDamage != null ? Number(p.rankings.countryDamage) : null;

  const base = `/countries/${encodeURIComponent(id)}`;
  const counts = await getCountryCounts(id);
  // Presence and the buff/debuff count come from a background snapshot (see country-presence.ts): a page render
  // never waits for 37 API requests. No snapshot yet means the three figures are simply not shown.
  const presence = await peekCountryPresence(id);
  // "updated 2m ago" rather than a clock time: the reader can judge freshness without doing arithmetic.
  const presenceAge = presence ? Math.max(0, now - Date.parse(presence.asOf)) : null;
  const tabs = countryTabs(id, m, "overview", { citizens: p.citizens?.total ?? null, wars: (p.wars ?? []).length, battles: battles.length, companies: counts.companies, units: counts.units });
  const pc = (k: string) => (d.m.t.effect as Record<string, string>)[k] ?? humanizeCode(k);
  const devFmt = (v: number | null | undefined) => (v == null ? d.m.ui.missing : nf.format(v));

  return (
    <div className="spy" data-sec="country">
      <PresenceRefresher countryId={p.id} stale={!presence} />
      <ProfileHeader
        d={d}
        crumbs={[{ href: "/countries", label: m.nav.countries }, { href: base, label: p.name }]}
        kicker={s.country}
        meta={<>
          {p.alliance ? <Link className="spill" data-tone="sec" href={`/alliances/${encodeURIComponent(p.alliance.allianceId)}`}>{p.alliance.name}</Link> : null}
          {p.enemy ? <span className="spill" data-tone="bad">{c.enemyCountry}: {safe(p.enemy.countryId) ? <Link href={`/countries/${encodeURIComponent(p.enemy.countryId)}`}>{countryName(p.enemy.countryId, d.dir)}</Link> : countryName(p.enemy.countryId, d.dir)}</span> : null}
          {p.discordUrl && /^https:\/\/discord\.(gg|com)\//.test(p.discordUrl) ? <DiscordButton href={p.discordUrl} label={c.discord} /> : null}
        </>}
        image={flagSrc(p.id) ? <img src={flagSrc(p.id) as string} alt="" width={72} height={54} /> : <Icon name="flag" size={26} />}
        imageFlag
        title={p.name}
        owner={<>
          <span>{c.regions}: <b>{nf.format(controlled.length)}</b></span>
          <span>{c.coreHeld}: <b>{coreHeld}/{coreRegions.length}</b></span>
          {p.specializedItem ? <span>{s.specialized}: <b>{humanizeCode(p.specializedItem)}</b></span> : null}
          {p.capitalRegionId ? <RegionLink id={p.capitalRegionId} d={d} /> : null}
        </>}
        actions={<PinButton labels={m.pins} target={{ type: "country", id: p.id, name: p.name, image: flagSrc(p.id), href: base }} />}
        infoLabel={m.pagesUi.head.information}
        wideInfo
        statsNote={<>
          {buildCounts && classified > 0 && classified < mixTotal ? <>{m.builds.classifiedOf.replace("{c}", nf.format(classified)).replace("{n}", nf.format(mixTotal))} · </> : null}
          {presenceAge !== null ? <span>{m.countryProfile.presenceAsOf.replace("{t}", presenceAge < 60_000 ? m.unitPage.justNow : m.unitPage.ago.replace("{t}", formatDuration(presenceAge, d.m.time)))}</span> : null}
        </>}
        stats={[
          { label: c.citizens, value: total == null ? null : nf.format(total) },
          { label: m.builds.eco, value: buildCounts && classified > 0 ? nf.format(buildCounts.eco) : null, icon: "eco", tone: "eco", href: `/builds/country/${encodeURIComponent(p.id)}/eco` },
          { label: m.builds.war, value: buildCounts && classified > 0 ? nf.format(buildCounts.war) : null, icon: "war", tone: "war", href: `/builds/country/${encodeURIComponent(p.id)}/war` },
          { label: m.builds.hybrid, value: buildCounts && classified > 0 ? nf.format(buildCounts.hybrid) : null, icon: "hybrid", tone: "hybrid", href: `/builds/country/${encodeURIComponent(p.id)}/hybrid` },
          { label: s.online, value: presence ? nf.format(presence.online) : null, icon: "online", tone: presence && presence.online > 0 ? "good" : undefined },
          { label: m.unitPage.buffs, value: presence ? nf.format(presence.buffs) : null, icon: "buff", tone: presence && presence.buffs > 0 ? "good" : undefined },
          { label: m.unitPage.debuffs, value: presence ? nf.format(presence.debuffs) : null, icon: "debuff", tone: presence && presence.debuffs > 0 ? "bad" : undefined },
        ]}
        tabs={<Tabs items={tabs} label={p.name} />}
      />

      {/* Statistics: every figure the rest of the page is built on, first thing under the header. */}
      <section className="scard" aria-label={c.statistics} style={{ marginBlockStart: "0.75rem" }}>
        <h2 className="scard-h"><span><Icon name="chart" size={14} />{c.statistics}</span></h2>
        <div className="tilegrid">
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.development}</span><span className="kpi-val">{devFmt(devNow)}</span></span></div>
          {p.worldSharePercent != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.worldShare}</span><span className="kpi-val">{p.worldSharePercent}%</span></span></div> : null}
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.activeCitizens}</span><span className="kpi-val">{active == null ? "—" : nf.format(active)}<small style={{ color: "var(--dim-2)" }}> / {total == null ? "—" : nf.format(total)}</small></span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.treasury}</span><span className="kpi-val"><Money value={p.treasury?.money} d={d} /></span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.revenueToday}</span><span className="kpi-val"><Money value={p.taxes?.revenueToday} d={d} /></span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.taxes}</span><span className="kpi-val">{taxTotal}%</span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.regions}</span><span className="kpi-val">{nf.format(controlled.length)}</span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.coreHeld}</span><span className="kpi-val">{coreHeld}<small style={{ color: "var(--dim-2)" }}> / {coreRegions.length}</small></span></span></div>
          {avgRegionDev != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{s.regionsAvgDev}</span><span className="kpi-val">{nf.format(avgRegionDev)}</span></span></div> : null}
          {counts.companies != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.companies}</span><span className="kpi-val">{nf.format(counts.companies)}</span></span></div> : null}
          {counts.units != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.units}</span><span className="kpi-val">{nf.format(counts.units)}</span></span></div> : null}
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.wars}</span><span className="kpi-val">{activeWars}</span></span></div>
          <div className="stat2"><span className="kpi-body"><span className="kpi-label">{c.battles}</span><span className="kpi-val">{wonBattles}-{lostBattles}</span></span></div>
        </div>
      </section>

      <div className="scols" data-2>
      {damage ? (
        <DamageBlock
          today={damage.today}
          week={damage.week}
          month={damage.month}
          all={damageAll}
          days={damage.days}
          format={(v) => compact.format(v)}
          labels={{ heading: m.damageBlock.heading, figure: m.damageBlock.figure, week: m.damageBlock.week, month: m.damageBlock.month, all: m.damageBlock.all, weekNote: m.damageBlock.weekNote, note: m.damageBlock.noteCountry, date: m.damageBlock.date, damage: m.damageBlock.damage, ofWeek: m.damageBlock.ofWeek, notYet: m.damageBlock.notYet }}
        />
      ) : null}


      {/* Live battles: what this country is fighting right now, one card per battle. */}
      <section className="scard" aria-label={c.liveBattles}>
        <h2 className="scard-h"><span><Icon name="battle" size={14} />{c.liveBattles}</span><small>{liveBattles} / {battles.length}</small></h2>
        <p className="sec-note">{c.battlesNote}</p>
        {live.length === 0 ? <p className="empty-mini">{c.noLiveBattles}</p> : (
          <div className="battlecards">
            {live.map((b) => {
              const aDmg = b.round?.attackerDamage ?? null;
              const dDmg = b.round?.defenderDamage ?? null;
              const aPts = b.round?.attackerPoints ?? null;
              const dPts = b.round?.defenderPoints ?? null;
              // The round's progress belongs to whoever is ahead; the cap is the game rule, never a guess.
              // Both sides advance from their own end of the strip toward the middle, up to the round's cap; whoever
              // reaches it first takes the round.
              const cap = rules.pointsToWinRound;
              const share = (pts: number | null) => (cap !== null && cap > 0 && pts !== null ? Math.min(100, Math.round((pts / cap) * 100)) : 0);
              const aPct = share(aPts);
              const dPct = share(dPts);
              return (
                <article className="battlecard" key={b.id}>
                  <Link className="bc-cover" href={`/battles/${encodeURIComponent(b.id)}`} aria-label={`${m.battlePage.back}`} />
                  {battleNames[b.id] ? <p className="bc-name" dir="auto">{battleNames[b.id]}</p> : null}
                  <div className="bc-main">
                    <div className="bc-side">
                      <span className="bc-top">
                        {b.attackerCountryId && safe(b.attackerCountryId) ? (
                          <Link href={`/countries/${encodeURIComponent(b.attackerCountryId)}`}>
                            <Flag id={b.attackerCountryId} d={d} />
                            <b className="bc-country" dir="auto">{countryName(b.attackerCountryId, d.dir)}</b>
                          </Link>
                        ) : <b className="bc-country" dir="auto">—</b>}
                      </span>
                      <span className="bc-sub">
                        <span className="bc-role">{m.battlePage.attacker}</span>
                        {aDmg ? <span className="bc-dmg"><b>{compact.format(Number(aDmg))}</b> {c.dmg}</span> : null}
                      </span>
                    </div>

                    <div className="bc-centre">
                      <span className="bc-head">
                        <span className="bc-state" data-live={b.status === "active" ? "true" : undefined}>
                          {b.status === "active" ? <i className="bc-dot" aria-hidden="true" /> : null}{s.live}
                        </span>
                        <span className="bc-line">{m.battlePage.round} {b.round?.number ?? b.currentRound ?? "—"}</span>
                      </span>
                      <span className="bc-score">
                        <Icon name="war" size={14} />
                        <b>{aPts ?? "—"}</b>
                        <span className="bc-dash" aria-hidden="true">·</span>
                        <b>{dPts ?? "—"}</b>
                        <Icon name="shield" size={14} />
                      </span>
                      {b.regionId ? <span className="bc-place">{regionName(b.regionId, d.dir)}</span> : null}
                    </div>

                    <div className="bc-side bc-side-r">
                      <span className="bc-top">
                        {b.defenderCountryId && safe(b.defenderCountryId) ? (
                          <Link href={`/countries/${encodeURIComponent(b.defenderCountryId)}`}>
                            <Flag id={b.defenderCountryId} d={d} />
                            <b className="bc-country" dir="auto">{countryName(b.defenderCountryId, d.dir)}</b>
                          </Link>
                        ) : <b className="bc-country" dir="auto">—</b>}
                      </span>
                      <span className="bc-sub">
                        <span className="bc-role">{m.battlePage.defender}</span>
                        {dDmg ? <span className="bc-dmg"><b>{compact.format(Number(dDmg))}</b> {c.dmg}</span> : null}
                      </span>
                    </div>

                    <span className="bc-more" aria-hidden="true">
                      <Icon name="chevronr" size={16} />
                      <span className="bc-more-t">{m.ui.details}</span>
                    </span>
                  </div>

                  <div className="bc-foot">
                    {cap !== null && (aPts !== null || dPts !== null) ? (
                      <span className="bc-progress">
                        <span className="bc-track" aria-hidden="true">
                          <span className="bc-half" data-side="attacker"><i style={{ inlineSize: `${aPct}%` }} /></span>
                          <span className="bc-half" data-side="defender"><i style={{ inlineSize: `${dPct}%` }} /></span>
                        </span>
                        <small className="bc-cap">/ {cap}</small>
                      </span>
                    ) : (
                      <span className="bc-progress"><span className="bc-nocap">{m.battlePage.points}</span></span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      </div>

      {/* Development hero: the number, the range it is measured over, the day strip. */}
      <div className="scols" data-2>
        <section className="scard">
          <div className="spy-hero">
            <div>
              <div className="spy-bn-label">{c.development}</div>
              <div className="spy-bn">{devFmt(devNow)}</div>
              <div className="spy-bn-sub">
                {p.worldSharePercent != null ? <span><b>{p.worldSharePercent}%</b> {c.worldShare}</span> : null}
                {devDelta != null ? <span className="spill" data-tone={devDelta >= 0 ? "good" : "bad"}>{devDelta >= 0 ? "+" : ""}{nf.format(devDelta)} · {devPct != null ? `${devPct >= 0 ? "+" : ""}${devPct.toFixed(1)}%` : "—"}</span> : null}
                <Source kind="api" d={d} />
              </div>
            </div>
            <div style={{ display: "grid", gap: "0.5rem" }}>
              <RangeSwitch base={base} current={range} ranges={RANGES} dShort={m.spy.dShort} available={full.length} note={m.sectionNotes.rangeHistory} />
              <BarHistogram
                points={strip.map((h) => h.value)}
                labels={strip.map((h) => h.label)}
                height={150}
                heading={c.development}
              />
              <dl className="kvg">
                <div><dt>{s.average}</dt><dd>{devFmt(devAvg)}</dd></div>
                <div><dt>{s.peak}</dt><dd>{devFmt(devPeak)}</dd></div>
                <div><dt>{c.coreHeld}</dt><dd>{coreHeld} / {coreRegions.length}</dd></div>
              </dl>
            </div>
          </div>
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="users" size={14} />{s.population}</span><small>{c.citizens}</small></h2>
          <p className="sec-note">{c.popNote}</p>
          <dl className="kvg">
            <div><dt>{c.citizens}</dt><dd>{total == null ? "—" : nf.format(total)}</dd></div>
            <div><dt>{s.active}</dt><dd>{active == null ? "—" : `${nf.format(active)} · ${total ? percent(active, total) : 0}%`}</dd></div>
            <div><dt>{s.regionsAvgDev}</dt><dd>{devFmt(avgRegionDev)}</dd></div>
            <div><dt>{s.taxBurden}</dt><dd>{taxTotal}%</dd></div>
            <div><dt>{c.revenueYesterday}</dt><dd><Money value={p.taxes?.revenueYesterday} d={d} /></dd></div>
          </dl>
          {active != null && total ? <span className="sbar" style={{ marginBlockStart: "0.6rem" }} aria-hidden="true"><i style={{ inlineSize: `${percent(active, total)}%` }} /></span> : null}
          {popSeries.length > 1 ? (
            <>
              <AreaChart points={popSeries.map((h) => h.citizens as number)} labels={popSeries.map((h) => h.label)} tone="sec" height={120} format={(v) => nf.format(Math.round(v))} />
              <p className="hint">{m.sectionNotes.popChart}</p>
            </>
          ) : null}
        </section>
      </div>


      <div className="scols" data-2>
        <section className="scard">
          <h2 className="scard-h"><span><Icon name="landmark" size={14} />{c.government}</span><small>{congress > 0 ? `${congress} ${term("role", "congress", d)}` : null}</small></h2>
          {holders.length === 0 ? <p className="empty-mini">{c.noItems}</p> : (
            <div className="table-scroll">
              <table className="dtable">
                <thead><tr><th>{s.role}</th><th>{c.player}</th><th>{s.since}</th></tr></thead>
                <tbody>
                  {holders.map((h) => (
                    <tr key={`${h.role}-${h.userId ?? h.username}`}>
                      <td><span className="spill">{term("role", h.role, d)}</span></td>
                      <td><PlayerChip id={h.userId} name={h.username ?? d.m.ui.missing} avatar={h.avatarUrl} d={d} /></td>
                      <td className="num"><Dt iso={h.startedAt} d={d} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {congress > 0 && <p className="hint"><Link href={`${base}/members`}>{term("role", "congress", d)}: {congress}</Link></p>}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="flag" size={14} />{c.rulingParty}</span></h2>
          {p.rulingParty ? (
            <>
              <p style={{ margin: "0 0 0.5rem" }}><Link href={`/parties/${encodeURIComponent(p.rulingParty.id)}`}>{p.rulingParty.name}</Link></p>
              <div className="chips" style={{ marginBlockEnd: "0.6rem" }}>
                {(p.rulingParty.choices ?? []).map((ch) => <span key={ch} className="spill">{humanizeCode(ch.replace(":", " "))}</span>)}
              </div>
              <dl className="kvg">
                {Object.entries(p.rulingParty.effects ?? {}).filter(([, v]) => v !== 0).map(([k, v]) => (
                  <div key={k}><dt>{pc(k)}</dt><dd style={{ color: v > 0 ? "var(--good)" : "var(--bad)" }}>{v > 0 ? "+" : ""}{v}%</dd></div>
                ))}
              </dl>
            </>
          ) : <p className="empty-mini">{c.noItems}</p>}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="coins" size={14} />{c.taxes}</span><small>{taxTotal}%</small></h2>
          <dl className="kvg">
            <div><dt>{c.taxIncome}</dt><dd>{p.taxes?.income ?? "—"}%</dd></div>
            <div><dt>{c.taxMarket}</dt><dd>{p.taxes?.market ?? "—"}%</dd></div>
            <div><dt>{c.taxSelfWork}</dt><dd>{p.taxes?.selfWork ?? "—"}%</dd></div>
            <div><dt>{c.taxProduction}</dt><dd>{p.taxes?.production ?? "—"}%</dd></div>
            <div><dt>{c.taxMax}</dt><dd>{p.taxes?.max ?? "—"}%</dd></div>
          </dl>
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="box" size={14} />{c.resources}</span><small>{resources.length}</small></h2>
          <p className="sec-note">{c.resourcesNote}</p>
          {resources.length === 0 ? <p className="empty-mini">{c.noItems}</p> : (
            <ul className="slist">
              {resources.slice(0, 8).map(([code, qty]) => (
                <li key={code}>
                  <span style={{ display: "grid", gap: "0.25rem", flex: 1 }}>
                    <ItemChip code={code} d={d} />
                    <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${resourceMax ? (qty / resourceMax) * 100 : 0}%` }} /></span>
                  </span>
                  <b>{nf.format(qty)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="scols" data-2>
        <section className="scard">
          <h2 className="scard-h"><span><Icon name="war" size={14} />{c.wars}</span><small>{(p.wars ?? []).length}</small></h2>
          <p className="sec-note">{c.warsTableNote}</p>
          {(p.wars ?? []).length === 0 ? <p className="empty-mini">{c.noWars}</p> : (
            <div className="table-scroll">
              <table className="dtable">
                <thead><tr><th>{s.against}</th><th>{c.declaredBy}</th><th>{s.duration}</th></tr></thead>
                <tbody>
                  {(p.wars ?? []).map((w) => {
                    const dur = warDurationMs({ declaredAt: w.declaredAt, endedAt: null }, now);
                    return (
                      <tr key={w.id}>
                        <td><CountryBadge id={w.otherCountryId} d={d} /></td>
                        <td><CountryBadge id={w.declaredBy} d={d} link={false} /></td>
                        <td className="num">{dur != null ? formatDuration(dur, d.m.time) : <Dt iso={w.declaredAt} d={d} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="battle" size={14} />{c.battles}</span><small>{wonBattles}–{lostBattles}{liveBattles ? ` · ${liveBattles} ${s.live}` : ""}</small></h2>
          <p className="sec-note">{c.battlesTableNote}</p>
          {battles.length === 0 ? <p className="empty-mini">{c.noBattles}</p> : (
            <div className="table-scroll">
              <table className="dtable">
                <thead><tr><th>{s.match}</th><th>{s.status}</th><th className="num">{s.score}</th></tr></thead>
                <tbody>
                  {battles.slice(0, 8).map((b) => (
                    <tr key={b.id}>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                          <CountryBadge id={b.attackerCountryId} d={d} /><span style={{ color: "var(--dim-2)", fontSize: 11 }}>{m.warsPage.versus}</span><CountryBadge id={b.defenderCountryId} d={d} />
                        </span>
                        <div style={{ marginBlockStart: "0.2rem" }}><RegionLink id={b.regionId} d={d} /></div>
                      </td>
                      <td><StatusBadge value={b.status} d={d} /></td>
                      <td className="num">{b.round?.attackerPoints != null ? `${b.round.attackerPoints} – ${b.round.defenderPoints ?? 0}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="shield" size={14} />{c.allianceAndPacts}</span></h2>
          <p className="sec-note">{c.allianceNote}</p>
          {p.alliance ? (
            <dl className="kvg" style={{ marginBlockEnd: "0.6rem" }}>
              <div><dt>{s.alliance}</dt><dd><Link href={`/alliances/${encodeURIComponent(p.alliance.allianceId)}`}>{p.alliance.name}</Link></dd></div>
              <div><dt>{s.status}</dt><dd><StatusBadge value={p.alliance.status} d={d} /></dd></div>
              <div><dt>{c.joined}</dt><dd><Dt iso={p.alliance.joinedAt} d={d} /></dd></div>
            </dl>
          ) : null}
          <h3 className="scard-h" style={{ marginBlockStart: "0.4rem" }}><span>{c.pacts}</span></h3>
          {(p.pacts ?? []).length === 0 ? <p className="empty-mini">{c.noItems}</p> : (
            <ul className="slist">{(p.pacts ?? []).map((x) => <li key={x.id}><CountryBadge id={x.otherCountryId} d={d} /><span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}><StatusBadge value={x.status} d={d} /><Dt iso={x.startsAt} d={d} /></span></li>)}</ul>
          )}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="globe" size={14} />{c.embassies}</span><small>{(summary.embassies?.abroad ?? []).length + (summary.embassies?.hosted ?? []).length}</small></h2>
          <p className="sec-note">{c.embassiesNote}</p>
          <h3 className="scard-h"><span>{c.abroad}</span><small>{(summary.embassies?.abroad ?? []).length}</small></h3>
          <div className="chips" style={{ marginBlockEnd: "0.6rem" }}>
            {(summary.embassies?.abroad ?? []).map((e) => <span key={e.countryId} className="spill"><CountryBadge id={e.countryId} d={d} />{e.mutual ? ` · ${c.mutual}` : ""}</span>)}
            {(summary.embassies?.abroad ?? []).length === 0 && <span className="empty-mini">{c.noItems}</span>}
          </div>
          <h3 className="scard-h"><span>{c.hosted}</span><small>{(summary.embassies?.hosted ?? []).length}</small></h3>
          <div className="chips">
            {(summary.embassies?.hosted ?? []).map((e) => <span key={e.countryId} className="spill"><CountryBadge id={e.countryId} d={d} />{e.mutual ? ` · ${c.mutual}` : ""}</span>)}
            {(summary.embassies?.hosted ?? []).length === 0 && <span className="empty-mini">{c.noItems}</span>}
          </div>
        </section>
      </div>

      <div className="scols" data-2>
        <section className="scard">
          <h2 className="scard-h"><span><Icon name="flag" size={14} />{c.coreRegionsTitle}</span><small>{coreHeld}/{coreRegions.length}</small></h2>
          <p className="sec-note">{c.coreRegionsNote}</p>
          <ul className="slist">
            {coreRegions.map((r) => (
              <li key={r.id}>
                <span><RegionLink id={r.id} d={d} />{r.isCapital ? <span className="spill" style={{ marginInlineStart: "0.4rem" }}>{c.capitalRegion}</span> : null}</span>
                <span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
                  {r.lost ? <span className="spill" data-tone="bad">{c.controlledBy} <CountryBadge id={r.controlledBy} d={d} link={false} /></span> : <span className="spill" data-tone="good">{m.countriesPage.held}</span>}
                  {r.development != null && <b>{nf.format(r.development)}</b>}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="map" size={14} />{c.controlledRegions}</span><small>{controlled.length}</small></h2>
          <p className="sec-note">{c.controlledNote}</p>
          <details>
            <summary>{c.viewAll}</summary>
            <ul className="slist" style={{ marginBlockStart: "0.5rem" }}>
              {controlled.map((r) => (
                <li key={r.id}>
                  <RegionLink id={r.id} d={d} />
                  <span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center" }}>
                    {r.occupied ? <span className="spill" data-tone="bad">{c.occupied}: <CountryBadge id={r.coreCountryId} d={d} link={false} /></span> : null}
                    {r.development != null && <b>{nf.format(r.development)}</b>}
                  </span>
                </li>
              ))}
            </ul>
          </details>
          {regionSeries.length > 1 ? (
            <>
              <AreaChart points={regionSeries.map((h) => h.regions as number)} labels={regionSeries.map((h) => h.label)} tone="sec" height={120} format={(v) => nf.format(Math.round(v))} />
              <p className="hint">{m.sectionNotes.regionsChart}</p>
            </>
          ) : null}
        </section>

        <section className="scard">
          <h2 className="scard-h"><span><Icon name="scale" size={14} />{c.elections}</span><Link href={`${base}/elections`}>{c.moreTabs}</Link></h2>
          <p className="sec-note">{c.electionsNote}</p>
          {(summary.elections?.finished ?? []).length === 0 ? <p className="empty-mini">{c.noItems}</p> : (
            <ul className="slist">
              {(summary.elections?.finished ?? []).slice(0, 4).map((e) => (
                <li key={e.id}>
                  <span><b>{e.label ?? humanizeCode(e.kind ?? "")}</b> <span className="hint"><Dt iso={e.finishedAt} d={d} /></span></span>
                  <span style={{ display: "inline-flex", gap: "0.4rem", alignItems: "center" }}>
                    {e.seats != null && <span className="spill">{e.seats} {c.seats}</span>}
                    {(e.winners ?? []).slice(0, 2).map((w) => <PlayerChip key={w.userId} id={w.userId} name={w.username} d={d} />)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Provenance meta={meta} m={m} note={`${m.ui.fromApi}: ${m.ui.live}. ${m.ui.calculated}: ${c.wars} / ${c.developmentHistory}.`} />
      {summary.generatedAt && <p className="provenance">{m.common.receivedAt}: <Dt iso={summary.generatedAt} d={d} /></p>}
    </div>
  );
}
