import Link from "next/link";
import { Suspense } from "react";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Tabs } from "@/components/Tabs";
import { Provenance } from "@/components/Provenance";
import { StateMessage } from "@/components/StateMessage";
import { BuildMixSkeleton, BuildMixView } from "@/features/builds/BuildMix";
import { summarizeBuilds } from "@/features/builds/classify";
import { CountryBadge, Flag, Money, RegionLink, StatusBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import type { Display } from "@/features/entities/display";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { PinButton } from "@/features/pins/PinButton";
import { summarizeMembers } from "@/features/units/profile";
import { UnitMembers, type MemberRow } from "@/features/units/UnitMembers";
import { getLocale, getMessages } from "@/i18n";
import type { Messages } from "@/i18n/messages";
import { loadBuilds, type BuildLoad } from "@/lib/data/players";
import { getUnitDetail } from "@/lib/data/units";
import type { UnitProfile } from "@/lib/domain/unit-detail";
import { formatDuration, humanizeCode } from "@/lib/format";

export const dynamic = "force-dynamic";
const skeleton = (h: string) => <div className="skeleton" style={{ blockSize: h }} />;

/** Build mix; awaits the shared (cached, capped) census promise so each profile is requested once per render. */
async function UnitBuilds({ unit, load, m, d }: { unit: UnitProfile; load: Promise<BuildLoad>; m: Messages; d: Display }) {
  const l = await load;
  return <BuildMixView counts={summarizeBuilds(unit.members.map((x) => x.id), l.results)} m={m.builds} nl={d.nl} link={{ entity: "unit", id: unit.id }} />;
}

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
  const top = ranked.slice(0, 5);
  const topMax = Number(ranked[0]?.weeklyDamage ?? 0);
  const weekTotal = ranked.reduce((a, x) => a + Number(x.weeklyDamage), 0);
  const avgMember = ranked.length ? Math.round(weekTotal / ranked.length) : null;
  const withDamage = ranked.filter((x) => Number(x.weeklyDamage) > 0).length;
  const byCountry = new Map<string, number>();
  for (const x of unit.members) if (x.countryId) byCountry.set(x.countryId, (byCountry.get(x.countryId) ?? 0) + 1);
  const countries = [...byCountry.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const base = `/units/${encodeURIComponent(unit.id)}`;

  const weeklyDamage = unit.stats?.weeklyDamage ?? null;
  const totalDamage = unit.stats?.totalDamage ?? null;
  const tournamentWins = unit.stats?.tournamentWins ?? null;
  const weekPct = weeklyDamage !== null && totalDamage !== null && Number(totalDamage) > 0 ? Math.min(100, (Number(weeklyDamage) / Number(totalDamage)) * 100) : null;
  const hqPct = unit.hq.level !== null && unit.hq.max ? Math.min(100, (unit.hq.level / unit.hq.max) * 100) : null;
  const dormPct = unit.dorm.level !== null && unit.dorm.max ? Math.min(100, (unit.dorm.level / unit.dorm.max) * 100) : null;
  const pctOf = (v: number, max: number) => (max > 0 ? Math.min(100, Math.max(2, (v / max) * 100)) : 0);

  return (
    <div className="spy" data-sec="unit">
      <ProfileHeader
        d={d}
        crumbs={[{ href: "/units", label: m.nav.units }, { href: base, label: unit.name }]}
        kicker={s.unit}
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
          ...(unit.hq.level !== null ? [{ icon: "landmark" as const, value: unit.hq.level, title: u.hq }] : []),
          ...(unit.dorm.level !== null ? [{ icon: "home" as const, value: unit.dorm.level, title: u.dorm }] : []),
        ]}
        actions={<PinButton labels={m.pins} target={{ type: "unit", id: unit.id, name: unit.name, image: unit.logoSrc, href: base }} />}
        infoLabel={m.pagesUi.head.information}
        stats={[
          { label: u.members, value: <>{sum.count}{unit.capacity !== null ? <> / {unit.capacity}</> : null}</>, tone: "sec" },
          { label: m.builds.eco, value: ecoCount, href: `${base}?tab=members&build=eco` },
          { label: m.builds.war, value: warCount, href: `${base}?tab=members&build=war` },
          { label: m.builds.hybrid, value: hybridCount, href: `${base}?tab=members&build=hybrid` },
          { label: u.buffs, value: buffKnown === 0 ? "—" : buffCount, tone: buffCount > 0 ? "good" : undefined, icon: "pill" },
          { label: u.debuffs, value: buffKnown === 0 ? "—" : debuffCount, tone: debuffCount > 0 ? "bad" : undefined, icon: "skull" },
          { label: s.online, value: sum.onlineKnown > 0 ? sum.online : "—", tone: sum.online > 0 ? "good" : undefined },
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
          <Suspense fallback={skeleton("14rem")}><UnitMembersSection unit={unit} load={load} m={m} d={d} build={buildFilter} /></Suspense>
        </section>
      ) : (
        <>
          <div className="scols" data-2>
            <div className="ucol">
              {/* Potential damage -> our weekly damage, with its share of lifetime and the per-member average. */}
              <section className="scard" aria-label={u.weekly}>
                <h2 className="scard-h"><span>{u.weekly}</span>{weekPct !== null ? <small>{weekPct.toFixed(0)}% {u.lifetime}</small> : null}</h2>
                <div className="spy-bn">{weeklyDamage !== null ? compact.format(Number(weeklyDamage)) : "—"}</div>
                <p className="hint">{weeklyDamage !== null ? `${nf.format(BigInt(weeklyDamage))} ${s.damage}` : u.notProvided}</p>
                {weekPct !== null ? <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${weekPct}%` }} /></span> : null}
                <dl className="kvg" style={{ marginBlockStart: "0.7rem" }}>
                  <div><dt>{s.avgPerMember}</dt><dd>{avgMember == null ? "—" : nf.format(avgMember)}</dd></div>
                  <div><dt>{s.active}</dt><dd>{withDamage} / {sum.count}</dd></div>
                  <div><dt>{u.lifetime}</dt><dd>{totalDamage !== null ? compact.format(Number(totalDamage)) : "—"}</dd></div>
                </dl>
              </section>

              {/* Damage by day -> our weekly damage split across the top members. */}
              <section className="scard" aria-label={u.topWeekly}>
                <h2 className="scard-h"><span>{u.topWeekly}</span><small>{top.length} / {sum.count}</small></h2>
                {top.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                  <ul className="barlist">
                    {top.map((x) => (
                      <li key={x.id}>
                        <span className="bl-name">
                          <RemoteImage src={x.avatar} size={22} round fallback={<span className="img-fallback" style={{ inlineSize: 22, blockSize: 22 }}>{x.name.slice(0, 2).toUpperCase()}</span>} />
                          <Link href={`/players/${encodeURIComponent(x.id)}`} title={x.name} dir="auto">{x.name}</Link>
                          {x.countryId ? <Flag id={x.countryId} d={d} /> : null}
                        </span>
                        <span className="bl-bar" aria-hidden="true"><i style={{ inlineSize: `${pctOf(Number(x.weeklyDamage ?? 0), topMax)}%` }} /></span>
                        <b className="bl-val">{x.weeklyDamage ? compact.format(Number(x.weeklyDamage)) : "—"}<small>{x.totalDamage ? compact.format(Number(x.totalDamage)) : "—"}</small></b>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">{u.calc}</p>
              </section>

              {/* Combat readiness -> our build mix. */}
              <section className="scard" aria-label={m.builds.title}>
                <h2 className="scard-h"><span>{m.builds.title}</span></h2>
                <Suspense fallback={<BuildMixSkeleton m={m.builds} nl={d.nl} />}><UnitBuilds unit={unit} load={load} m={m} d={d} /></Suspense>
              </section>
            </div>

            <div className="ucol">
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
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label"><Icon name="pill" size={11} /> {u.buffs}</span><span className="kpi-val">{buffKnown === 0 ? "—" : buffCount}</span></span></div>
                  <div className="stat2"><span className="kpi-body"><span className="kpi-label"><Icon name="skull" size={11} /> {u.debuffs}</span><span className="kpi-val">{buffKnown === 0 ? "—" : debuffCount}</span></span></div>
                </div>
              </section>

              {/* Today's targets -> members by country. */}
              <section className="scard" aria-label={u.byCountry}>
                <h2 className="scard-h"><span>{u.byCountry}</span><small>{byCountry.size}</small></h2>
                {countries.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                  <ul className="barlist">
                    {countries.map(([cid, n]) => (
                      <li key={cid}>
                        <span className="bl-name"><CountryBadge id={cid} d={d} /></span>
                        <span className="bl-bar" aria-hidden="true"><i style={{ inlineSize: `${pctOf(n, sum.count)}%` }} /></span>
                        <b className="bl-val">{n}<small>/ {sum.count}</small></b>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>

          <div className="scols" data-2 style={{ marginBlockStart: "1.1rem" }}>
            {/* Pill activity -> headquarters and dormitories with their progress. */}
            <section className="scard">
              <h2 className="scard-h"><span><Icon name="shield" size={14} />{u.hq}</span><small>{u.level} {unit.hq.level ?? "—"}{unit.hq.max !== null ? ` / ${unit.hq.max}` : ""}</small></h2>
              {hqPct !== null ? <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${hqPct}%` }} /></span> : null}
              <dl className="kvg" style={{ marginBlockStart: "0.6rem" }}>
                {unit.hq.attackBonus !== null ? <div><dt>{u.attackBonus}</dt><dd>{unit.hq.attackBonus}</dd></div> : null}
                {unit.hq.nextAttackBonus !== null ? <div><dt>{u.nextLevel}</dt><dd>{unit.hq.nextAttackBonus}</dd></div> : null}
              </dl>
              <h2 className="scard-h" style={{ marginBlockStart: "1rem" }}><span><Icon name="unit" size={14} />{u.dorm}</span><small>{u.level} {unit.dorm.level ?? "—"}{unit.dorm.max !== null ? ` / ${unit.dorm.max}` : ""}</small></h2>
              {dormPct !== null ? <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${dormPct}%` }} /></span> : null}
              <dl className="kvg" style={{ marginBlockStart: "0.6rem" }}>
                <div><dt>{u.capacity}</dt><dd>{unit.dorm.capacity ?? unit.capacity ?? "—"}</dd></div>
                {unit.dorm.nextCapacity !== null ? <div><dt>{u.nextLevel}</dt><dd>{unit.dorm.nextCapacity}</dd></div> : null}
              </dl>
            </section>

            {/* Mercenary contracts -> our tournaments. */}
            <section className="scard">
              <h2 className="scard-h"><span><Icon name="trophy" size={14} />{u.tournaments}</span><small>{unit.tournaments.length}</small></h2>
              {unit.tournaments.length === 0 ? <p className="empty-mini">{u.notProvided}</p> : (
                <ul className="slist">
                  {unit.tournaments.map((t) => (
                    <li key={t.id}>
                      <span dir="auto">{t.name ?? u.tournament}</span>
                      <span style={{ display: "inline-flex", gap: "0.4rem", alignItems: "center" }}>
                        {t.won ? <span className="spill" data-tone="good">{u.winner}</span> : t.runnerUp ? <span className="spill">{u.runnerUp}</span> : t.result ? <span className="spill">{t.result}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="scard" style={{ marginBlockStart: "1.1rem" }}>
            <h2 className="scard-h"><span><Icon name="contract" size={14} />{u.details}</span></h2>
            <dl className="kvg">
              {unit.createdAt ? <div><dt>{s.joined}</dt><dd>{new Date(unit.createdAt).toLocaleDateString(d.nl)}</dd></div> : null}
              <div><dt>{u.hq}</dt><dd>{unit.hq.level ?? "—"}{unit.operations.hqStatus ? ` · ${humanizeCode(unit.operations.hqStatus)}` : ""}</dd></div>
              <div><dt>{u.dorm}</dt><dd>{unit.dorm.level ?? "—"}</dd></div>
              {unit.operations.applications !== null ? <div><dt>{u.applications}</dt><dd>{nf.format(unit.operations.applications)}</dd></div> : null}
              {unit.operations.healthPerHelp !== null ? <div><dt>{u.healthPerHelp}</dt><dd>{nf.format(unit.operations.healthPerHelp)}</dd></div> : null}
              {unit.operations.helpCooldownHours !== null ? <div><dt>{u.helpCooldown}</dt><dd>{u.hours.replace("{n}", nf.format(unit.operations.helpCooldownHours))}</dd></div> : null}
              {unit.operations.moveCost !== null ? <div><dt>{u.moveCost}</dt><dd><Money value={unit.operations.moveCost} d={d} /></dd></div> : null}
              {unit.operations.nationalityChangeAt ? <div><dt>{u.nationalityChange}</dt><dd>{new Date(unit.operations.nationalityChangeAt).toLocaleDateString(d.nl)}</dd></div> : null}
              {unit.operations.refund ? <div><dt>{u.dissolution}</dt><dd>{unit.operations.refund.percent !== null ? `${nf.format(unit.operations.refund.percent)}%` : "—"}{unit.operations.refund.money !== null ? <> · <Money value={unit.operations.refund.money} d={d} /></> : null}</dd></div> : null}
              {unit.description ? <div><dt>{u.description}</dt><dd style={{ textAlign: "start", fontWeight: 400, color: "var(--dim)" }} dir="auto">{unit.description}</dd></div> : null}
            </dl>
          </section>
        </>
      )}

      <Provenance meta={res.meta} m={m} />
    </div>
  );
}
