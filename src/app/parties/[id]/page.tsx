import { LazyAvatar } from "@/features/entities/LazyAvatar";
import Link from "next/link";
import { Suspense } from "react";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Provenance } from "@/components/Provenance";
import { BuildMix, BuildMixSkeleton } from "@/features/builds/BuildMix";
import { countryName } from "@/features/entities/display";
import { getDisplay } from "@/features/entities/display.server";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { DataView } from "@/features/explorer/DataView";
import { Dt, Flag, Money } from "@/features/entities/entities";
import { PinButton } from "@/features/pins/PinButton";
import { ethicLabel } from "@/features/politics/ethics";
import { PartyMembersTable, type PartyMemberRow } from "@/features/politics/PartyMembersTable";
import { getLocale, getMessages } from "@/i18n";
import { getPartyDetail } from "@/lib/data/world";
import { formatDate, humanizeCode } from "@/lib/format";
import { mediaSrc } from "@/lib/media";
import s from "./party.module.css";

export const dynamic = "force-dynamic";
const safe = (v: string) => /^[A-Za-z0-9_-]{1,80}$/.test(v);

export default async function PartyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = getMessages(await getLocale());
  const t = m.worldParties;
  const sp = m.spy;
  let res;
  try { res = await getPartyDetail(id); } catch (e) { return <><h1>{t.title}</h1><ApiErrorState error={e} retryLabel={m.common.retry} /></>; }
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const p = res.party;
  // Unrecognised response shape: keep the generic viewer instead of guessing.
  if (!p) return <><div className="page-head"><h1>{t.title} · {id}</h1></div><DataView data={res.raw} section={null} detailLinks={false} labels={m.explorer} d={d} /><Provenance meta={res.meta} m={m} /></>;
  const logo = mediaSrc(p.logoUrl, d.mediaOrigin);
  const memberCount = p.members ?? res.members.length;
  const x = res.extras;
  const roleRank = (r: string | null) => ({ leader: 0, treasurer: 1, officer: 2, member: 3 } as Record<string, number>)[r ?? "member"] ?? 4;
  const roleLabel = (r: string | null) => (t.roles as Record<string, string>)[r ?? "member"] ?? humanizeCode(r ?? "member");
  const rows: PartyMemberRow[] = res.members.map((mm) => ({ id: mm.id, name: mm.name, avatar: mediaSrc(mm.avatarUrl, d.mediaOrigin), role: mm.role ?? "member", roleLabel: roleLabel(mm.role), roleRank: roleRank(mm.role), level: mm.level, joinedAt: mm.joinedAt, joinedText: formatDate(mm.joinedAt, d.nl) }));
  const axisOrder = ["posture", "economy", "borders", "rule"];
  const choices = [...(x.ethics?.choices ?? [])].sort((a, b) => axisOrder.indexOf(a.axis) - axisOrder.indexOf(b.axis));
  const effLabel = (k: string, v: number) => `${(t.effect as Record<string, string>)[k] ?? humanizeCode(k.replace(/Percent$/, ""))} ${v > 0 ? "+" : ""}${nf.format(v)}%`;
  const ethicName = (code: string) => ethicLabel(code, m.partiesPage.ethic, humanizeCode);
  const base = `/parties/${encodeURIComponent(id)}`;
  const byRole = ["leader", "treasurer", "officer", "member"].map((r) => ({ r, n: rows.filter((z) => z.role === r).length })).filter((z) => z.n > 0);

  return (
    <div className="spy" data-sec="party">
      <ProfileHeader
        d={d}
        crumbs={[{ href: "/parties", label: t.title }, { href: base, label: p.name }]}
        kicker={sp.party}
        countryId={p.countryId && safe(p.countryId) ? p.countryId : null}
        meta={<>
          {p.ruling ? <span className="spill" data-tone="sec">{t.ruling}</span> : null}
          {x.status && x.status !== "active" ? <span className="spill">{humanizeCode(x.status)}</span> : null}
          {p.createdAt ? <span className="spill">{t.founded} {formatDate(p.createdAt, d.nl)}</span> : null}
        </>}
        image={<RemoteImage src={logo} size={56} round fallback={<span aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>} />}
        title={p.name}
        owner={p.leaderName ? <span className="nm-with-avatar">{t.leader}: <LazyAvatar playerId={p.leaderId} size={18} />{p.leaderId && safe(p.leaderId) ? <Link href={`/players/${encodeURIComponent(p.leaderId)}`}>{p.leaderName}</Link> : p.leaderName}</span> : undefined}
        actions={<PinButton labels={m.pins} target={{ type: "party", id, name: p.name, image: logo, href: base }} />}
        infoLabel={m.pagesUi.head.information}
        stats={[
          { label: t.members, value: nf.format(memberCount), tone: "sec" },
          { label: sp.council, value: x.councilSeats != null ? nf.format(x.councilSeats) : null, row: 2 },
          { label: sp.treasury, value: x.treasury ? <Money value={x.treasury} d={d} /> : null, row: 2 },
          { label: sp.ethics, value: choices.length || (p.ethics?.length ?? 0), row: 2 },
          { label: t.motionHours, value: x.councilMotionHours != null ? `${nf.format(x.councilMotionHours)}${t.hours}` : null, row: 2 },
        ]}
      />

      {p.description ? <p className="hint" dir="auto" style={{ marginBlock: "0 0.75rem", color: "var(--dim)" }}>{p.description}</p> : null}

      <div className="scols" data-2>
        <section className="scard" aria-labelledby="eth">
          <h2 className="scard-h" id="eth"><span><Icon name="scale" size={14} />{t.ethicsTitle}</span><small>{choices.length ? `${choices.length} / 4` : ""}</small></h2>
          <p className="sec-note">{m.sectionNotes.partyEthics}</p>
          {choices.length === 0 && !(p.ethics && p.ethics.length) ? <p className="empty-mini">{t.ethicsNone}</p> : (
            <>
              <ul className="slist">
                {choices.map((c) => (
                  <li key={c.axis} style={{ display: "grid", gap: "0.25rem", justifyItems: "stretch" }}>
                    <span style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "0.6rem" }}>
                      <span style={{ color: "var(--dim-2)", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase" }}>{(t.axis as Record<string, string>)[c.axis] ?? humanizeCode(c.axis)}</span>
                      <b style={{ fontSize: 14 }}>{ethicName(c.code)}</b>
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <span style={{ display: "inline-flex", gap: 3 }} role="img" aria-label={`${t.level} ${c.level ?? 0}`}>
                        {[1, 2, 3].map((n) => <i key={n} style={{ inlineSize: 14, blockSize: 4, borderRadius: 2, background: n <= (c.level ?? 0) ? "var(--sec)" : "rgba(255,255,255,0.09)", boxShadow: n <= (c.level ?? 0) ? "0 0 8px var(--sec-45)" : "none" }} />)}
                      </span>
                      <span style={{ color: "var(--dim)", fontSize: 12 }}>{Object.entries(c.effects).map(([k, v]) => effLabel(k, v)).join(" · ")}</span>
                      {/* The fanatic tag sits at the far end of the effect line, never above the level track: on a phone
                          it read as part of the bar. */}
                      {c.fanatic ? <span className="spill" data-tone="sec" style={{ marginInlineStart: "auto" }}>{t.fanatic}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              {choices.length === 0 && p.ethics && <div className="chips">{p.ethics.map((e) => <span key={e} className="spill">{ethicName(e)}</span>)}</div>}
              {x.ethics && (x.ethics.changedAt || x.ethics.nextChangeAt || x.ethics.cooldownDays != null) && (
                <dl className="kvg" style={{ marginBlockStart: "0.7rem" }}>
                  {x.ethics.changedAt && <div><dt>{t.ethicsChanged}</dt><dd>{formatDate(x.ethics.changedAt, d.nl)}</dd></div>}
                  {x.ethics.nextChangeAt && <div><dt>{t.ethicsNext}</dt><dd>{formatDate(x.ethics.nextChangeAt, d.nl)}</dd></div>}
                  {x.ethics.cooldownDays != null && <div><dt>{t.ethicsCooldown}</dt><dd>{nf.format(x.ethics.cooldownDays)} {t.days}</dd></div>}
                </dl>
              )}
            </>
          )}
        </section>

        <section className="scard" aria-labelledby="pol">
          <h2 className="scard-h" id="pol"><span><Icon name="landmark" size={14} />{t.politicsTitle}</span></h2>
          <p className="sec-note">{m.sectionNotes.partyPolitics}</p>
          <dl className="kvg">
            {x.treasury != null && <div><dt>{t.treasury}</dt><dd><Money value={x.treasury} d={d} /></dd></div>}
            {x.councilSeats != null && <div><dt>{t.council}</dt><dd>{nf.format(x.councilSeats)}</dd></div>}
            {x.councilMotionHours != null && <div><dt>{t.motionHours}</dt><dd>{nf.format(x.councilMotionHours)} {t.hours}</dd></div>}
            <div><dt>{sp.members}</dt><dd>{nf.format(memberCount)}</dd></div>
          </dl>
          <h3 className="scard-h" style={{ marginBlock: "0.9rem 0.4rem" }}><span>{t.nextElection}</span></h3>
          <p className="sec-note">{m.sectionNotes.partyElection}</p>
          {x.nextElection && (x.nextElection.candidacyOpensAt || x.nextElection.votingOpensAt || x.nextElection.closesAt) ? (
            <ul className="slist">
              {x.nextElection.candidacyOpensAt && <li><span>{t.candidacyOpens}</span><span><Dt iso={x.nextElection.candidacyOpensAt} d={d} /></span></li>}
              {x.nextElection.votingOpensAt && <li><span>{t.votingOpens}</span><span><Dt iso={x.nextElection.votingOpensAt} d={d} /></span></li>}
              {x.nextElection.closesAt && <li><span>{t.electionCloses}</span><span><Dt iso={x.nextElection.closesAt} d={d} /></span></li>}
            </ul>
          ) : <p className="empty-mini">{t.noElection}</p>}
        </section>
      </div>

      {res.members.length > 0 && (
        <div style={{ margin: "0.75rem 0" }}>
          <Suspense fallback={<BuildMixSkeleton m={m.builds} nl={d.nl} />}>
            <BuildMix ids={res.members.map((y) => y.id)} m={m.builds} nl={d.nl} link={{ entity: "party", id }} lowerBound={p.members != null && p.members > res.members.length} />
          </Suspense>
        </div>
      )}

      <section className="scard">
        <h2 className="scard-h">
          <span><Icon name="users" size={14} />{t.memberList}</span>
          <small>{nf.format(rows.length)}{p.members != null && p.members !== rows.length ? ` / ${nf.format(p.members)}` : ""}</small>
        </h2>
        <p className="sec-note">{m.sectionNotes.partyMembers}</p>
        {byRole.length > 0 ? (
          <div className="chips" style={{ marginBlockEnd: "0.6rem" }}>
            {byRole.map((z) => <span key={z.r} className="chipx" data-on={z.r === "leader"}>{roleLabel(z.r)} <b>{z.n}</b></span>)}
          </div>
        ) : null}
        {rows.length === 0 ? <p className={s.note}>{t.noMembers}</p> : <PartyMembersTable rows={rows} nl={d.nl} labels={{ player: m.builds.colPlayer, role: t.role, level: m.builds.colLevel, joined: t.joined }} />}
      </section>
      <p className={s.note}>{t.sourceNote}</p>
      <Provenance meta={res.meta} m={m} />
    </div>
  );
}
