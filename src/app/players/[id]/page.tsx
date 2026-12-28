import Link from "next/link";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Info } from "@/components/Info";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Provenance } from "@/components/Provenance";
import { StateMessage } from "@/components/StateMessage";
import { BuildBadge, ScoreBars } from "@/features/builds/BuildViews";
import { classifyBuild } from "@/features/builds/classify";
import { groupSkills, type SkillGroup } from "@/features/builds/skills";
import { CountryBadge, Dt, ItemIcon, Money, RegionLink } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { PinButton } from "@/features/pins/PinButton";
import { getLocale, getMessages } from "@/i18n";
import { getPlayerCompanies } from "@/lib/data/economy";
import { getPlayerProfile } from "@/lib/data/players";
import { getUnits } from "@/lib/data/units";
import { DamageBlock } from "@/features/damage/DamageBlock";
import { getGovernmentHistory, getPartyLogo, getRanking } from "@/lib/data/world";
import { CareerTimeline, type CareerCategory, type CareerEvent } from "@/features/players/CareerTimeline";
import { buildTimeline } from "@/features/players/timeline";
import { formatDateTime, formatDuration, humanizeCode } from "@/lib/format";
import { mediaSrc } from "@/lib/media";
import { rarityColor } from "@/lib/rarity";
import { countryName, itemName, term } from "@/features/entities/display";

export const dynamic = "force-dynamic";

const CAT_COLOR: Record<CareerCategory, string> = { account: "#94a3b8", president: "#19c8ff", vice: "#4f6cf7", minister: "#a855f7", congress: "#34d399", other: "#6d7d9c" };

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = getMessages(await getLocale());
  const b = m.builds, u = m.unitPage, pp = m.playerPage, s = m.spy;
  let res;
  try { res = await getPlayerProfile(id); } catch (e) { return <><h1>{m.nav.players}</h1><ApiErrorState error={e} retryLabel={m.common.retry} /></>; }
  if (!res.player) return <StateMessage tone="empty" title={u.notFound} detail={id} />;
  const p = res.player;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const compact = new Intl.NumberFormat(d.nl, { notation: "compact", maximumFractionDigits: 1 });
  const build = p.hasSkills ? classifyBuild(p.skills) : null;
  const groups = groupSkills(p.skills);
  const names = b.skills as Record<string, string>;
  /** Message label for a build kind (the messages block nests objects, so the value is read as unknown first). */
  const buildName = (k: string) => { const v = (b as Record<string, unknown>)[k]; return typeof v === "string" ? v : k; };
  const groupTitle: Record<SkillGroup["key"], string> = { war: pp.combatSkills, eco: pp.ecoSkills, shared: pp.neutralSkills, other: pp.otherSkills };
  // Damage today: both numbers come from the game's own player damage board, so neither is derived.
  const damageBoard = await getRanking("playerDamage", { period: "daily", limit: 100 }).catch(() => null);
  const damageRows = damageBoard?.rows ?? [];
  const damageRow = damageRows.find((r) => r.subjectId === p.id) ?? null;
  const damageBest = damageRows[0] ?? null;
  const showDamage = !!damageRow && !!damageBest && Number(damageBest.value) > 0;

  const companies = await getPlayerCompanies(p.id, { limit: 6 }).catch(() => null);
  const history = p.countryId ? await getGovernmentHistory(p.countryId).catch(() => null) : null;
  const events = buildTimeline({ userId: p.id, joinedAt: p.joinedAt, countryId: p.countryId, history: history?.rows ?? [] });
  const when = (iso: string) => formatDateTime(iso, d.nl, d.m.time.utc) ?? d.m.ui.missing;
  const category = (code: string): CareerCategory => code === "president" ? "president" : code === "vicePresident" ? "vice" : code.startsWith("minister") ? "minister" : code === "congress" ? "congress" : "other";
  const items: CareerEvent[] = events.map((e) => e.kind === "account"
    ? { id: e.id, category: "account", title: pp.accountCreated, startMs: Date.parse(e.startedAt), endMs: null, ongoing: false, lines: [{ label: pp.startedLabel, value: when(e.startedAt) }] }
    : { id: e.id, category: category(e.code), title: term("role", e.code, d), startMs: Date.parse(e.startedAt), endMs: e.endedAt ? Date.parse(e.endedAt) : null, ongoing: !e.endedAt, lines: [
        ...(e.countryId ? [{ label: pp.countryLabel, value: countryName(e.countryId, d.dir) }] : []),
        { label: pp.startedLabel, value: when(e.startedAt) },
        ...(e.endedAt ? [{ label: pp.endedLabel, value: when(e.endedAt) }] : []),
        ...(e.source ? [{ label: pp.sourceLabel, value: (pp.source as Record<string, string>)[e.source] ?? humanizeCode(e.source) }] : []),
        ...(e.endReason ? [{ label: pp.reasonLabel, value: humanizeCode(e.endReason) }] : []),
      ] });
  const nowMs = Date.now();
  const offices = items.filter((x) => x.category !== "account").length;
  const legendCats = [...new Set(items.map((x) => x.category))];

  // Crests for the unit and party named in the header: the unit list already carries every logo, the party needs its own request.
  const unitLogo = p.unit ? await getUnits().then((r) => r.units.find((x) => x.id === p.unit!.id)?.logoSrc ?? null).catch(() => null) : null;
  const partyLogo = p.party ? await getPartyLogo(p.party.id).then((path) => mediaSrc(path, d.mediaOrigin)).catch(() => null) : null;

  const skillList = (g: SkillGroup) => (
    <table className="dtable">
      <thead><tr><th>{pp.colSkill}</th><th className="num">{pp.colLevel}</th><th>{pp.colProgress}</th></tr></thead>
      <tbody>
        {g.skills.map((k) => (
          <tr key={k.code}>
            <td>{names[k.code] ?? humanizeCode(k.code)}</td>
            <td className="num"><b>{k.level}</b><span style={{ color: "var(--dim-2)" }}> / {k.maxLevel}</span></td>
            <td><span className="sbar" role="img" aria-label={`${k.level} / ${k.maxLevel}`}><i style={{ inlineSize: `${k.pct}%`, background: g.key === "eco" ? "var(--good)" : g.key === "war" ? "var(--sec)" : "var(--dim)" }} /></span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const primary = groups.filter((g) => g.key === "war" || g.key === "eco");
  const secondary = groups.filter((g) => g.key === "shared" || g.key === "other");
  const damageCells = [
    { label: s.daily, v: p.damage.day }, { label: s.weekly, v: p.damage.week }, { label: s.monthly, v: p.damage.month }, { label: s.lifetime, v: p.damage.total },
  ].filter((x) => x.v !== null);
  const eco = p.economy?.lifetime;
  const ecoRecent = p.economy?.recent;
  const base = `/players/${encodeURIComponent(p.id)}`;

  // Level progress inside the current level; only when the API gave a sane window.
  const lvlPct = p.levelProgress ? Math.min(100, Math.max(0, ((p.levelProgress.xp - p.levelProgress.levelStart) / (p.levelProgress.next - p.levelProgress.levelStart)) * 100)) : null;
  // Progress toward the next rank, measured in total damage between the two rank floors.
  const totalDamage = p.damage.total !== null ? Number(p.damage.total) : null;
  const nextFloor = p.rankNext?.minDamage ?? null;
  const rankPct = totalDamage !== null && nextFloor !== null && p.rankMinDamage !== null && nextFloor > p.rankMinDamage
    ? Math.min(100, Math.max(0, ((totalDamage - p.rankMinDamage) / (nextFloor - p.rankMinDamage)) * 100)) : null;
  const stim = p.stimulant;
  const stimLeft = stim?.endsAt ? Date.parse(stim.endsAt) - nowMs : null;
  const buffTone = stim ? (stim.percent >= 0 ? "good" : "bad") : undefined;

  return (
    <div className="spy" data-sec="player">
      {items.length > 0 ? (
        <section className="scard" aria-label={pp.timeline}>
          <h2 className="scard-h">
            <span><Icon name="clock" size={14} />{pp.timeline}<small>{items.length} · {offices} {s.offices}</small></span>
            <ul className="legend">
              {legendCats.map((c) => (
                <li key={c}><i style={{ ["--c" as string]: CAT_COLOR[c] }} />{c === "account" ? pp.accountCreated : c === "president" ? term("role", "president", d) : c === "vice" ? term("role", "vicePresident", d) : c === "minister" ? pp.minister : c === "congress" ? term("role", "congress", d) : pp.otherOffice}</li>
              ))}
            </ul>
          </h2>
          <CareerTimeline items={items} nowMs={nowMs} nl={d.nl} rtl={d.locale === "ar"} label={pp.timeline} ongoingLabel={pp.ongoing} todayLabel={pp.today} />
        </section>
      ) : null}

      <div className="scols" data-2>
        <div className="ucol">
          <ProfileHeader
            stack
            d={d}
            crumbs={[{ href: "/players", label: m.nav.players }, { href: base, label: p.name }]}
            countryId={p.countryId}
            meta={<>
              {p.rankCode ? <span className="spill">{humanizeCode(p.rankCode)}</span> : null}
              {p.online !== null ? <span className="spill" data-tone={p.online ? "good" : undefined}>{p.online ? u.onlineNow : u.offline}</span> : null}
              {p.premium ? <span className="spill" data-tone="good">{pp.premium}</span> : null}
              {build?.kind ? <Link href={`/builds/player/${encodeURIComponent(p.id)}/${build.kind}`} title={b.openList.replace("{kind}", buildName(build.kind))}><BuildBadge kind={build.kind} m={b} /></Link> : null}
            </>}
            image={<RemoteImage src={p.avatar} size={56} round fallback={<span aria-hidden="true"><Icon name="user" size={26} /></span>} />}
            title={p.name}
            owner={(p.unit || p.party || p.homeRegionId) ? <>
              {p.unit ? (
                <Link href={`/units/${encodeURIComponent(p.unit.id)}`} title={p.unit.name} className="nm-link">
                  {unitLogo ? <RemoteImage src={unitLogo} size={18} cls="nm-img" fallback={<Icon name="unit" size={13} />} /> : <Icon name="unit" size={13} />} {p.unit.name}{p.unit.role ? ` · ${humanizeCode(p.unit.role)}` : ""}
                </Link>
              ) : null}
              {p.party ? (
                <Link href={`/parties/${encodeURIComponent(p.party.id)}`} title={p.party.name} className="nm-link">
                  {partyLogo ? <RemoteImage src={partyLogo} size={18} cls="nm-img" fallback={<Icon name="landmark" size={13} />} /> : <Icon name="landmark" size={13} />} {p.party.name}{p.party.role ? ` · ${humanizeCode(p.party.role)}` : ""}
                </Link>
              ) : null}
              {p.homeRegionId ? <RegionLink id={p.homeRegionId} d={d} /> : null}
            </> : undefined}
            actions={<PinButton labels={m.pins} target={{ type: "player", id: p.id, name: p.name, image: p.avatar, href: base }} />}
            infoLabel={m.pagesUi.head.information}
            stats={[
              { label: s.level, value: p.level, tone: "sec" },
              { label: s.rank, value: p.prestige != null ? nf.format(p.prestige) : null, tone: "good" },
              { label: s.offices, value: offices, tone: "sec" },
              { label: pp.badges, value: p.badges.length, tone: "good" },
              { label: pp.recruits, value: p.referrals != null ? nf.format(p.referrals) : null },
            ]}
          />
        </div>

        <div className="ucol">
            <section className="scard" aria-label={pp.damageTitle}>
              <h2 className="scard-h"><span><Icon name="flame" size={14} />{pp.damageTitle}</span></h2>
              <p className="sec-note">{m.sectionNotes.playerDamage}</p>
              {showDamage ? (
                <DamageBlock
                  embedded
                  value={Number(damageRow!.value)}
                  best={Number(damageBest!.value)}
                  bestName={damageBest!.subjectId === p.id ? null : damageBest!.name}
                  format={(v) => compact.format(v)}
                  labels={{ heading: m.damageBlock.heading, note: m.damageBlock.notePlayer, figure: m.damageBlock.figure, ofBest: m.damageBlock.ofBest, bestToday: m.damageBlock.bestToday, behind: m.damageBlock.behind, top: m.damageBlock.top }}
                />
              ) : null}
              <dl className="kvg" style={{ marginBlockStart: "0.7rem" }}>
                {damageCells.filter((x) => !(showDamage && x.label === s.daily)).map((x) => (
                  <div key={x.label}><dt>{x.label}</dt><dd title={x.v ?? undefined}>{x.v != null ? nf.format(BigInt(x.v)) : "—"}</dd></div>
                ))}
              </dl>
              {eco || ecoRecent ? (
                <>
                  <h3 className="scard-h" style={{ marginBlockStart: "0.9rem" }}><span><Icon name="coins" size={14} />{pp.economyTitle}</span>{eco?.from ? <small>{pp.since} {when(eco.from)}</small> : null}</h3>
                  <div className="tilegrid">
                    {eco?.wagesEarned != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.wages}</span><span className="kpi-val"><Money value={String(eco.wagesEarned)} d={d} /></span></span></div> : null}
                    {eco?.unitsProduced != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.produced}</span><span className="kpi-val">{nf.format(eco.unitsProduced)}</span></span></div> : null}
                    {eco?.shiftsWorked != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.shifts}</span><span className="kpi-val">{nf.format(eco.shiftsWorked)}</span></span></div> : null}
                    {eco?.employeeShifts != null ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.employeeShifts}</span><span className="kpi-val">{nf.format(eco.employeeShifts)}</span></span></div> : null}
                    {eco?.marketBuys ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.buys}</span><span className="kpi-val">{nf.format(eco.marketBuys.trades ?? 0)} <small className="kv-sub">{nf.format(eco.marketBuys.units ?? 0)} {pp.units}</small></span></span></div> : null}
                    {eco?.marketSells ? <div className="stat2"><span className="kpi-body"><span className="kpi-label">{pp.sells}</span><span className="kpi-val">{nf.format(eco.marketSells.trades ?? 0)} <small className="kv-sub">{nf.format(eco.marketSells.units ?? 0)} {pp.units}</small></span></span></div> : null}
                  </div>
                </>
              ) : null}
            </section>
            <div className="actioncards">
              <Link className="actioncard" href="/rankings/playerDamage?period=daily">
                <span className="ac-icon"><Icon name="trend" size={22} /></span>
                <span className="ac-body"><b>{pp.dailyStats}</b><span>{pp.dailyStatsDesc}</span></span>
                <Icon name="chevronr" size={16} />
              </Link>
              <Link className="actioncard" href="/rankings">
                <span className="ac-icon"><Icon name="chart" size={22} /></span>
                <span className="ac-body"><b>{pp.hof}</b><span>{pp.hofDesc}</span></span>
                <Icon name="chevronr" size={16} />
              </Link>
            </div>
        </div>
      </div>

        <section className="scard" aria-label={pp.info}>
          <h2 className="scard-h"><span><Icon name="user" size={14} />{pp.info}</span>{p.referrals !== null ? <small>{pp.recruits}: {nf.format(p.referrals)}</small> : null}</h2>
          {p.bio ? <p className="p-bio" dir="auto">{p.bio}</p> : null}
          <dl className="kvg">
            {stim ? (
              <div>
                <dt>{pp.status}</dt>
                <dd>
                  <span className="spill" data-tone={buffTone}>{stim.percent > 0 ? `${pp.buff} +${nf.format(stim.percent)}%` : `${pp.debuff} ${nf.format(stim.percent)}%`}</span>
                  {stimLeft !== null && stimLeft > 0 ? <small className="kv-sub">{pp.endsIn.replace("{t}", formatDuration(stimLeft, d.m.time))}</small> : null}
                </dd>
              </div>
            ) : <div><dt>{pp.status}</dt><dd className="muted">{pp.noStatus}</dd></div>}
            {p.level != null ? (
              <div>
                <dt>{pp.levelProgress}</dt>
                <dd>
                  <span className="kv-inline">{nf.format(p.level)}</span>
                  {p.levelProgress ? <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${lvlPct ?? 0}%` }} /></span> : null}
                  {p.levelProgress ? <small className="kv-sub">{nf.format(p.levelProgress.xp)} / {nf.format(p.levelProgress.next)}</small> : null}
                </dd>
              </div>
            ) : null}
            {p.rankCode ? (
              <div>
                <dt>{pp.rankProgress.replace("{r}", p.rankNext?.code ? humanizeCode(p.rankNext.code) : "—")}</dt>
                <dd>
                  {rankPct !== null ? <span className="sbar" aria-hidden="true"><i style={{ inlineSize: `${rankPct}%` }} /></span> : <span className="muted">{pp.topRank}</span>}
                  {p.rankNext?.minDamage != null ? <small className="kv-sub">{nf.format(p.rankNext.minDamage)}</small> : null}
                </dd>
              </div>
            ) : null}
            {p.homeRegionId ? <div><dt>{pp.homeRegion}</dt><dd><RegionLink id={p.homeRegionId} d={d} /></dd></div> : null}
            {p.offices.length > 0 ? <div><dt>{pp.officesTitle}</dt><dd>{p.offices.map((o) => <span key={o} className="chip">{term("role", o, d)}</span>)}</dd></div> : null}
            {p.rankCode ? <div><dt>{pp.rank}</dt><dd>{humanizeCode(p.rankCode)}{p.rankAttackBonusPercent !== null ? ` · +${nf.format(p.rankAttackBonusPercent)}%` : ""}</dd></div> : null}
            {p.joinedAt ? <div><dt>{pp.joined}</dt><dd><Dt iso={p.joinedAt} d={d} /></dd></div> : null}
            {p.lastActiveAt ? <div><dt>{pp.lastActive}</dt><dd><Dt iso={p.lastActiveAt} d={d} /></dd></div> : null}
            {p.unit?.role ? <div><dt>{pp.unitRole}</dt><dd>{humanizeCode(p.unit.role)}</dd></div> : null}
            {p.party?.role ? <div><dt>{pp.partyRole}</dt><dd>{humanizeCode(p.party.role)}</dd></div> : null}
            {p.prestige != null ? <div><dt>{s.rank}</dt><dd>{nf.format(p.prestige)}</dd></div> : null}
            {eco?.shiftsWorked != null ? <div><dt>{s.companies}</dt><dd>{nf.format(eco.shiftsWorked)}</dd></div> : null}
          </dl>
          {p.badges.length > 0 ? (
            <>
              <h3 className="scard-h" style={{ marginBlockStart: "0.8rem" }}><span><Icon name="trophy" size={14} />{pp.badges}</span><small>{p.badges.length}</small></h3>
              <ul className="badgelist">
                {p.badges.map((x) => (
                  <li key={x.code} title={x.lastAt ? `${pp.lastEarned}: ${when(x.lastAt)}` : undefined}>
                    <b dir="auto">{x.label}</b>
                    {x.count > 1 ? <span className="badge-n">×{nf.format(x.count)}</span> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>


      {p.equipment && p.equipment.length > 0 ? (
        <section className="scard" aria-label={pp.equipment} style={{ marginBlockStart: "0.75rem" }}>
          <h2 className="scard-h"><span><Icon name="shield" size={14} />{pp.equipment}</span><small>{p.equipment.length}</small></h2>
          <div className="table-scroll">
            <table className="dtable">
              <thead><tr><th>{pp.colSlot}</th><th>{pp.colItem}</th><th>{pp.colRarity}</th><th className="num">{pp.colDurability}</th><th>{pp.colStats}</th></tr></thead>
              <tbody>
                {p.equipment.map((e) => (
                  <tr key={e.slot}>
                    <td>{term("slot", e.slot, d)}</td>
                    <td>
                      <span className="who">
                        <ItemIcon code={e.itemCode} rarity={e.rarity} size={26} />
                        <b dir="auto">{itemName(e.itemCode, d)}</b>
                      </span>
                    </td>
                    <td style={{ color: e.rarity ? rarityColor(e.rarity) : undefined }}>{e.rarity ? term("rarity", e.rarity, d) : "—"}</td>
                    <td className="num">{e.durability !== null ? nf.format(e.durability) : "—"}</td>
                    <td style={{ color: "var(--dim)" }}>
                      {e.stats && Object.keys(e.stats).length > 0
                        ? Object.entries(e.stats).slice(0, 3).map(([k, v]) => `${(b.skills as Record<string, string>)[k] ?? humanizeCode(k)} +${nf.format(v)}`).join(" · ")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">{pp.equipmentNote}</p>
        </section>
      ) : null}

      <div className="scols" data-2 style={{ marginBlockStart: "0.75rem" }}>
        <section className="scard" aria-label={b.title}>
          <h2 className="scard-h"><span><Icon name="flame" size={14} />{b.title}</span>{build?.kind ? <BuildBadge kind={build.kind} m={b} /> : null}</h2>
          <p className="sec-note">{m.sectionNotes.playerBuild}</p>
          {!build ? <p className="empty-mini">{b.noSkills}</p> : (
            <>
              <ScoreBars result={build} m={b} nl={d.nl} />
              <p className="hint">{b.skillsEligible.replace("{n}", String(build.warEligible + build.ecoEligible))} · {b.provisional}</p>
            </>
          )}
          <Info title={b.methodTitle}><p>{b.method}</p></Info>
        </section>

        <section className="scard" aria-label={pp.recentActivity}>
          <h2 className="scard-h"><span><Icon name="clock" size={14} />{pp.recentActivity}</span><small>{p.activity.length}</small></h2>
          <p className="sec-note">{m.sectionNotes.playerActivity}</p>
          {p.activity.length === 0 ? <p className="empty-mini">{pp.noActivityFeed}</p> : (
            <table className="dtable">
              <thead><tr><th>{pp.colEvent}</th><th className="num">{pp.colWhen}</th></tr></thead>
              <tbody>
                {p.activity.slice(0, 8).map((a) => (
                  <tr key={a.id}>
                    <td dir="auto">{a.summary}</td>
                    <td className="num" style={{ color: "var(--dim-2)" }}>{a.at ? when(a.at) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {primary.length > 0 ? (
        <section className="scard" aria-label={pp.skillsTitle} style={{ marginBlockStart: "0.75rem" }}>
          <h2 className="scard-h"><span><Icon name="shield" size={14} />{pp.skillsTitle}</span></h2>
          <p className="sec-note">{m.sectionNotes.playerSkills}</p>
          <div className="scols" data-2 style={{ margin: 0 }}>
            {primary.map((g) => (
              <div key={g.key}>
                <h3 className="scard-h" style={{ marginBlockEnd: "0.45rem" }}><span>{groupTitle[g.key]}</span><small>{nf.format(g.levels)} / {nf.format(g.capacity)}</small></h3>
                {skillList(g)}
              </div>
            ))}
          </div>
          {secondary.length > 0 ? (
            <details style={{ marginBlockStart: "0.6rem" }}>
              <summary>{pp.moreSkills}</summary>
              {secondary.map((g) => <div key={g.key}><h3 className="scard-h"><span>{groupTitle[g.key]}</span></h3>{skillList(g)}</div>)}
              <p className="hint">{pp.neutralNote}</p>
            </details>
          ) : null}
        </section>
      ) : null}

      {companies && companies.rows.length > 0 ? (
        <section className="scard" aria-label={pp.companies} style={{ marginBlockStart: "0.75rem" }}>
          <h2 className="scard-h">
            <span><Icon name="factory" size={14} />{pp.companies}</span>
            <small>{companies.total !== null ? nf.format(companies.total) : ""}</small>
            {companies.total !== null && companies.total > companies.rows.length ? <Link href={`${base}/companies`}>{m.playerCompaniesPage.viewAll}</Link> : null}
          </h2>
          <div className="table-scroll">
            <table className="dtable">
              <thead><tr><th>{s.companies}</th><th>{s.level}</th><th>{s.role}</th><th>{s.joined}</th></tr></thead>
              <tbody>
                {companies.rows.map((c) => (
                  <tr key={c.id}>
                    <td><b dir="auto" title={c.name}>{c.name}</b><div style={{ color: "var(--dim-2)", fontSize: 11.5 }}>{humanizeCode(c.itemCode)}</div></td>
                    <td className="num">{c.level != null ? nf.format(c.level) : "—"}</td>
                    <td className="num">{c.workers != null ? `${nf.format(c.workers)} ${pp.workers}` : "—"}</td>
                    <td>{c.regionId ? <RegionLink id={c.regionId} d={d} /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <Provenance meta={res.meta} m={m} />
    </div>
  );
}
