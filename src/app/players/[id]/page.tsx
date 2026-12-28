import Link from "next/link";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Info } from "@/components/Info";
import { PageBanner } from "@/components/PageBanner";
import { Provenance } from "@/components/Provenance";
import { StateMessage } from "@/components/StateMessage";
import { BuildBadge, ScoreBars } from "@/features/builds/BuildViews";
import { classifyBuild } from "@/features/builds/classify";
import { groupSkills, type SkillGroup } from "@/features/builds/skills";
import { CountryBadge, Dt, RegionLink } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { PinButton } from "@/features/pins/PinButton";
import { getLocale, getMessages } from "@/i18n";
import { getPlayerCompanies } from "@/lib/data/economy";
import { getPlayerProfile } from "@/lib/data/players";
import { getGovernmentHistory } from "@/lib/data/world";
import { CareerTimeline, type CareerCategory, type CareerEvent } from "@/features/players/CareerTimeline";
import { buildTimeline } from "@/features/players/timeline";
import { formatDateTime, humanizeCode } from "@/lib/format";
import { countryName, term } from "@/features/entities/display";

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
  const small = (v: string | null) => (v === null ? "—" : compact.format(Number(v)));
  const build = p.hasSkills ? classifyBuild(p.skills) : null;
  const groups = groupSkills(p.skills);
  const names = b.skills as Record<string, string>;
  const groupTitle: Record<SkillGroup["key"], string> = { war: pp.combatSkills, eco: pp.ecoSkills, shared: pp.neutralSkills, other: pp.otherSkills };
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

  const skillList = (g: SkillGroup) => (
    <ul className="skilllist">
      {g.skills.map((k) => (
        <li key={k.code}><span>{names[k.code] ?? humanizeCode(k.code)}</span><span className="sbar" role="img" aria-label={`${k.level} / ${k.maxLevel}`}><i style={{ inlineSize: `${k.pct}%`, background: g.key === "eco" ? "var(--good)" : g.key === "war" ? "var(--sec)" : "var(--dim)" }} /></span><b>{k.level}<small> / {k.maxLevel}</small></b></li>
      ))}
    </ul>
  );
  const primary = groups.filter((g) => g.key === "war" || g.key === "eco");
  const secondary = groups.filter((g) => g.key === "shared" || g.key === "other");
  const damageCells = [
    { label: s.daily, v: p.damage.day }, { label: s.weekly, v: p.damage.week }, { label: s.monthly, v: p.damage.month }, { label: s.lifetime, v: p.damage.total },
  ].filter((x) => x.v !== null);
  const eco = p.economy?.lifetime;
  const base = `/players/${encodeURIComponent(p.id)}`;

  return (
    <div className="spy" data-sec="player">
      <PageBanner
        crumbs={[{ href: "/players", label: m.nav.players }, { href: base, label: p.name }]}
        badge={<RemoteImage src={p.avatar} size={56} round fallback={<span aria-hidden="true"><Icon name="user" size={26} /></span>} />}
        label={s.player}
        title={<>{p.name}{build?.kind ? <BuildBadge kind={build.kind} m={b} /> : null}{p.online !== null ? <span className="spill" data-tone={p.online ? "good" : undefined}>{p.online ? u.onlineNow : u.offline}</span> : null}</>}
        desc={<>
          {p.countryId ? <CountryBadge id={p.countryId} d={d} /> : null}
          {p.unit ? <Link href={`/units/${encodeURIComponent(p.unit.id)}`} title={p.unit.name} className="nm-link"><Icon name="unit" size={13} /> {p.unit.name}</Link> : null}
          {p.party ? <Link href={`/parties/${encodeURIComponent(p.party.id)}`} title={p.party.name} className="nm-link"><Icon name="landmark" size={13} /> {p.party.name}</Link> : null}
          {p.rankCode ? <span className="spill">{humanizeCode(p.rankCode)}</span> : null}
        </>}
        actions={<PinButton labels={m.pins} target={{ type: "player", id: p.id, name: p.name, image: p.avatar, href: base }} />}
        inds={[
          { label: s.level, value: p.level ?? "—", tone: "sec" },
          ...damageCells.slice(0, 3).map((x) => ({ label: x.label, value: small(x.v) })),
          { label: s.lifetime, value: small(p.damage.total) },
          { label: s.offices, value: offices },
        ]}
      />

      {items.length > 0 ? (
        <section className="scard" aria-label={pp.timeline}>
          <h2 className="scard-h">
            <span><Icon name="clock" size={14} />{pp.timeline}</span>
            <small>{items.length} · {offices} {s.offices}</small>
          </h2>
          <CareerTimeline items={items} nowMs={nowMs} nl={d.nl} rtl={d.locale === "ar"} label={pp.timeline} ongoingLabel={pp.ongoing} todayLabel={pp.today} />
          <ul className="legend" style={{ marginBlockStart: "0.6rem" }}>
            {legendCats.map((c) => (
              <li key={c}><i style={{ ["--c" as string]: CAT_COLOR[c] }} />{c === "account" ? pp.accountCreated : c === "president" ? term("role", "president", d) : c === "vice" ? term("role", "vicePresident", d) : c === "minister" ? pp.minister : c === "congress" ? term("role", "congress", d) : pp.otherOffice}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="scols" data-2 style={{ marginBlockStart: "0.75rem" }}>
        <section className="scard" aria-label={b.title}>
          <h2 className="scard-h"><span><Icon name="flame" size={14} />{b.title}</span>{build?.kind ? <BuildBadge kind={build.kind} m={b} /> : null}</h2>
          {!build ? <p className="empty-mini">{b.noSkills}</p> : (
            <>
              <ScoreBars result={build} m={b} nl={d.nl} />
              <p className="hint">{b.skillsEligible.replace("{n}", String(build.warEligible + build.ecoEligible))} · {b.provisional}</p>
            </>
          )}
          <Info title={b.methodTitle}><p>{b.method}</p></Info>
        </section>

        <section className="scard" aria-label={pp.activity}>
          <h2 className="scard-h"><span><Icon name="user" size={14} />{pp.activity}</span></h2>
          <dl className="kvg">
            {p.rankCode ? <div><dt>{pp.rank}</dt><dd>{humanizeCode(p.rankCode)}</dd></div> : null}
            {p.joinedAt ? <div><dt>{pp.joined}</dt><dd><Dt iso={p.joinedAt} d={d} /></dd></div> : null}
            {p.lastActiveAt ? <div><dt>{pp.lastActive}</dt><dd><Dt iso={p.lastActiveAt} d={d} /></dd></div> : null}
            {p.unit?.role ? <div><dt>{pp.unitRole}</dt><dd>{humanizeCode(p.unit.role)}</dd></div> : null}
            {p.party?.role ? <div><dt>{pp.partyRole}</dt><dd>{humanizeCode(p.party.role)}</dd></div> : null}
            {p.prestige != null ? <div><dt>{s.rank}</dt><dd>{nf.format(p.prestige)}</dd></div> : null}
            {eco?.shiftsWorked != null ? <div><dt>{s.companies}</dt><dd>{nf.format(eco.shiftsWorked)}</dd></div> : null}
          </dl>
          {!p.rankCode && !p.joinedAt && !p.lastActiveAt && !p.unit?.role && !p.party?.role ? <p className="empty-mini">{pp.noActivity}</p> : null}
        </section>
      </div>

      {primary.length > 0 ? (
        <section className="scard" aria-label={pp.skillsTitle} style={{ marginBlockStart: "0.75rem" }}>
          <h2 className="scard-h"><span><Icon name="shield" size={14} />{pp.skillsTitle}</span></h2>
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
