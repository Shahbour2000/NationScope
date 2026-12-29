import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { RankList } from "@/components/RankList";
import { describeError } from "@/lib/api/errors";
import { Avatar, CountryBadge, Flag, RegionLink } from "@/features/entities/entities";
import { countryName, itemName, type Display } from "@/features/entities/display";
import type { Messages } from "@/i18n/messages";
import { getCompanyStats, getTrades } from "@/lib/data/economy";
import { getUnits } from "@/lib/data/units";
import { getAlliances, getBattleHistory, getBattles, getCountries, getHistory, getRanking } from "@/lib/data/world";
import { eventText } from "@/i18n/api-glossary";
import { formatDuration, humanizeCode } from "@/lib/format";
import { newestFirst, ongoingBattles } from "@/features/wars/state";

interface Ctx { m: Messages; d: Display }
type Tone = "blue" | "red" | "green" | "gold" | "purple";

const compact = (nl: string, v: string): { text: string; full: string } => {
  const n = /^\d+$/.test(v) ? Number(v) : NaN;
  const full = Number.isFinite(n) ? new Intl.NumberFormat(nl).format(BigInt(v)) : v;
  return { text: Number.isFinite(n) ? new Intl.NumberFormat(nl, { notation: "compact", maximumFractionDigits: 1 }).format(n) : v, full };
};

export function Kpi({ icon, tone, value, label, href }: { icon: IconName; tone: Tone; value: ReactNode; label: string; href: string }) {
  return (
    <Link href={href} className="kpi">
      <span className="kpi-ico" data-tone={tone}><Icon name={icon} size={22} /></span>
      <span className="kpi-body"><span className="kpi-val">{value}</span><span className="kpi-label" title={label}>{label}</span></span>
    </Link>
  );
}

const Fail = ({ e, ctx }: { e: unknown; ctx: Ctx }) => <p className="banner" role="alert">{ctx.m.overview.unavailable}: {describeError(e).title}</p>;
export const KpiSkeleton = () => <div className="kpi" aria-hidden="true"><span className="kpi-ico skeleton" /><span className="kpi-body"><span className="skeleton" style={{ inlineSize: "3rem", blockSize: "1.4rem" }} /><span className="skeleton" style={{ inlineSize: "5rem" }} /></span></div>;

export async function HeroKpi({ kind, ctx }: { kind: "countries" | "alliances" | "citizens" | "regions" | "battles"; ctx: Ctx }) {
  const t = ctx.m.overview.tiles, nf = new Intl.NumberFormat(ctx.d.nl);
  try {
    if (kind === "alliances") { const r = await getAlliances(); return <Kpi icon="shield" tone="green" href="/alliances" label={t.alliances} value={nf.format(r.rows.filter((a) => a.status === "active").length)} />; }
    if (kind === "battles") { const r = await getBattles("active"); return <Kpi icon="battle" tone="red" href="/battles" label={t.activeBattles} value={nf.format(ongoingBattles(r.rows).length)} />; }
    const r = await getCountries();
    if (kind === "regions") return <Kpi icon="map" tone="purple" href="/regions" label={t.regions} value={nf.format(r.countries.reduce((n, c) => n + (c.regions ?? 0), 0))} />;
    if (kind === "countries") return <Kpi icon="globe" tone="blue" href="/countries" label={t.countries} value={nf.format(r.countries.length)} />;
    return <Kpi icon="users" tone="gold" href="/countries" label={ctx.m.overview.activeCitizens} value={nf.format(r.countries.reduce((n, c) => n + (c.activeCitizens ?? 0), 0))} />;
  } catch (e) { return <Kpi icon="flag" tone="blue" href="/" label={ctx.m.overview.unavailable} value={describeError(e).title.slice(0, 12)} />; }
}

export async function TopCountries({ ctx }: { ctx: Ctx }) {
  try {
    const { rows } = await getRanking("countryDamage", { limit: 5 });
    return <RankList label={ctx.m.overview.topCountries} icon={<Icon name="flame" size={14} />}
      items={rows.slice(0, 5).map((r) => { const v = compact(ctx.d.nl, r.value); return { key: r.subjectId, rank: r.rank, href: `/countries/${encodeURIComponent(r.subjectId)}`, lead: <Flag id={r.subjectId} d={ctx.d} />, name: countryName(r.subjectId, ctx.d.dir) || r.name, value: v.text, valueTitle: v.full }; })} />;
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}

export async function TopPlayers({ ctx }: { ctx: Ctx }) {
  try {
    const { rows } = await getRanking("playerDamage", { limit: 5 });
    return <RankList label={ctx.m.overview.topPlayers} icon={<Icon name="flame" size={14} />}
      items={rows.slice(0, 5).map((r) => { const v = compact(ctx.d.nl, r.value); return { key: r.subjectId, rank: r.rank, href: `/players/${encodeURIComponent(r.subjectId)}`, lead: <Avatar path={r.avatarUrl} d={ctx.d} />, name: r.name, value: v.text, valueTitle: v.full, tail: r.countryId ? <span className="rk-flag"><Flag id={r.countryId} d={ctx.d} /></span> : null }; })} />;
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}

const EVENT: Record<string, { icon: IconName; tone: Tone }> = {
  battle: { icon: "battle", tone: "red" }, ownership: { icon: "map", tone: "blue" }, treaty: { icon: "shield", tone: "green" },
  election: { icon: "landmark", tone: "purple" }, law: { icon: "scale", tone: "gold" }, tournament: { icon: "trophy", tone: "gold" },
};
const tidy = (s: string) => s.replace(/\b([a-z]+)\.([a-z_]+)\b/g, (_, a: string, b: string) => `${humanizeCode(a)} ${humanizeCode(b).toLowerCase()}`);

export async function LatestEvents({ ctx }: { ctx: Ctx }) {
  try {
    const { rows } = await getHistory();
    const now = Date.now();
    return (
      <ul className="eventlist">
        {rows.slice(0, 5).map((x) => {
          const ev = EVENT[x.type] ?? { icon: "clock" as IconName, tone: "blue" as Tone };
          const ms = now - Date.parse(x.at);
          const ago = Number.isFinite(ms) ? (ms < 60_000 ? ctx.m.unitPage.justNow : ctx.m.unitPage.ago.replace("{t}", formatDuration(ms, ctx.d.m.time))) : "";
          const cid = x.countryIds?.[0];
          return (
            <li key={x.key}>
              <span className="kpi-ico sm" data-tone={ev.tone}><Icon name={ev.icon} size={16} /></span>
              {cid ? <span className="ev-flag"><Flag id={cid} d={ctx.d} /></span> : null}
              <span className="ev-text"><span className="ev-title" title={eventText(x.summary ?? "", ctx.d.locale) ?? tidy(x.summary ?? "")} dir="auto">{eventText(x.summary ?? "", ctx.d.locale) ?? tidy(x.summary ?? "")}</span><small>{ago}</small></span>
            </li>
          );
        })}
      </ul>
    );
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}

export async function WorldStats({ ctx }: { ctx: Ctx }) {
  const t = ctx.m.overview.tiles, nf = new Intl.NumberFormat(ctx.d.nl);
  const [c, co, u] = await Promise.allSettled([getCountries(), getCompanyStats(), getUnits()]);
  const cell = (icon: IconName, tone: Tone, label: string, value: string | null, href: string) => (
    <Link href={href} className="stat2"><span className="kpi-ico" data-tone={tone}><Icon name={icon} size={20} /></span><span className="kpi-body"><span className="kpi-label">{label}</span><span className="kpi-val">{value ?? "—"}</span></span></Link>
  );
  return (
    <div className="stats2">
      {cell("users", "blue", t.citizens, c.status === "fulfilled" ? nf.format(c.value.countries.reduce((n, x) => n + (x.citizens ?? 0), 0)) : null, "/countries")}
      {cell("factory", "gold", t.companies, co.status === "fulfilled" && co.value.totals ? nf.format(co.value.totals.companies) : null, "/economy/companies/stats")}
      {cell("unit", "purple", t.units, u.status === "fulfilled" ? nf.format(u.value.units.length) : null, "/units")}
    </div>
  );
}

/** The single Active Battles section. Only battles that are genuinely in progress (see features/wars/state.ts) are listed. */
export async function ActiveBattles({ ctx }: { ctx: Ctx }) {
  const o = ctx.m.overview, b = ctx.m.battlesPage, nf = new Intl.NumberFormat(ctx.d.nl);
  try {
    const res = await getBattles("active");
    const live = newestFirst(ongoingBattles(res.rows));
    // The request is capped at 100 rows, so a full page means the real count may be higher.
    const capped = res.rows.length >= 100;
    return (
      <>
        <header><h2><span className="live-dot" aria-hidden="true" />{o.tiles.activeBattles} <span className="count-pill">{nf.format(live.length)}{capped ? "+" : ""}</span></h2><Link className="viewall" href="/battles">{o.viewAll} <Icon name="chevronr" size={14} /></Link></header>
        {live.length === 0 ? <p className="empty-mini">{b.noBattles}</p> : (
          <ul className="battle-live">
            {live.slice(0, 6).map((x) => (
              <li key={x.id}>
                <Link href={`/battles/${encodeURIComponent(x.id)}`} className="bl-row">
                  <span className="bl-sides"><CountryBadge id={x.attackerCountryId} d={ctx.d} link={false} /><b>{x.attackerRounds ?? 0} : {x.defenderRounds ?? 0}</b><CountryBadge id={x.defenderCountryId} d={ctx.d} link={false} /></span>
                  <span className="bl-meta"><Icon name="map" size={13} /> <RegionLink id={x.regionId} d={ctx.d} link={false} />{x.round?.number ?? x.currentRound ? <small> · {b.round} {x.round?.number ?? x.currentRound}</small> : null}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}

const dmgOf = (r: { round?: { attackerDamage?: unknown; defenderDamage?: unknown } | null }): number =>
  Number(r.round?.attackerDamage ?? 0) + Number(r.round?.defenderDamage ?? 0);

/** The largest finished battles the API still returns, ranked by the damage recorded on their last round. */
export async function BiggestBattles({ ctx }: { ctx: Ctx }) {
  const o = ctx.m.overview, nf = new Intl.NumberFormat(ctx.d.nl);
  try {
    const res = await getBattleHistory(100);
    const top = res.rows
      .map((r) => ({ r, dmg: dmgOf(r) }))
      .filter((x) => x.dmg > 0)
      .sort((a, b) => b.dmg - a.dmg)
      .slice(0, 5);
    if (top.length === 0) return <p className="empty-mini">{ctx.m.battlesPage.noBattles}</p>;
    return (
      <ul className="battle-live">
        {top.map(({ r, dmg }) => (
          <li key={r.id}>
            <Link href={`/battles/${encodeURIComponent(r.id)}`} className="bl-row">
              <span className="bl-sides"><CountryBadge id={r.attackerCountryId} d={ctx.d} link={false} /><b>{compact(ctx.d.nl, String(Math.round(dmg))).text}</b><CountryBadge id={r.defenderCountryId} d={ctx.d} link={false} /></span>
              <span className="bl-meta"><Icon name="map" size={13} /> <RegionLink id={r.regionId} d={ctx.d} link={false} />{r.winner ? <small> · {r.winner === "attacker" ? ctx.m.battlePage.attacker : r.winner === "defender" ? ctx.m.battlePage.defender : r.winner}</small> : null}</span>
            </Link>
          </li>
        ))}
      </ul>
    );
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}

/** Price change per item inside the newest trade sample the API returns (one request, all items). */
export async function MarketMoves({ ctx }: { ctx: Ctx }) {
  const nf = new Intl.NumberFormat(ctx.d.nl);
  try {
    const { rows } = await getTrades(100);
    const by = new Map<string, { first: bigint; last: bigint; n: number }>();
    for (const t of [...rows].reverse()) {
      const p = BigInt(t.price);
      const cur = by.get(t.itemCode);
      if (!cur) by.set(t.itemCode, { first: p, last: p, n: 1 });
      else { cur.last = p; cur.n += 1; }
    }
    const moves = [...by].map(([itemCode, v]) => ({ itemCode, change: v.first > 0n ? Number(((v.last - v.first) * 10000n) / v.first) / 100 : 0, last: v.last, n: v.n }))
      // A single trade is not a move: only goods with a few trades in the sample are ranked.
      .filter((m) => m.n >= 5)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 5);
    if (moves.length === 0) return <p className="empty-mini">{ctx.m.economyPage.noTrades}</p>;
    return (
      <ul className="movers">
        {moves.map((m) => (
          <li key={m.itemCode} className="mover">
            <Link href={`/market/${encodeURIComponent(m.itemCode)}`} className="mover-name">{itemName(m.itemCode, ctx.d)}</Link>
            <span className="mover-px">{new Intl.NumberFormat(ctx.d.nl, { maximumFractionDigits: 2 }).format(Number(m.last) / 10000)}</span>
            <span className={`mover-chg ${m.change >= 0 ? "up" : "down"}`}>{new Intl.NumberFormat(ctx.d.nl, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(m.change)}%</span>
            <span className="mover-vol">{nf.format(m.n)}</span>
          </li>
        ))}
      </ul>
    );
  } catch { return <p className="empty-mini">{ctx.m.overview.unavailable}</p>; }
}
