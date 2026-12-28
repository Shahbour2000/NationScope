import Link from "next/link";
import { ScrollNav } from "@/components/ScrollNav";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon, type IconName } from "@/components/Icon";
import { Provenance } from "@/components/Provenance";
import { Avatar, Flag } from "@/features/entities/entities";
import { RemoteImage } from "@/features/entities/RemoteImage";
import { getDisplay } from "@/features/entities/display.server";
import { boardLabel } from "@/features/rankings/boardLabels";
import { getLocale, getMessages } from "@/i18n";
import { getUnits } from "@/lib/data/units";
import { getGameLeaderboards, getRanking } from "@/lib/data/world";
import type { RankingRow } from "@/lib/domain/world";

export const dynamic = "force-dynamic";
const PERIODS = ["all", "monthly", "weekly", "daily"] as const;
const link = (t: string, id: string) => (t === "user" ? `/players/${id}` : t === "mu" ? `/units/${id}` : t === "country" ? `/countries/${id}` : t === "alliance" ? `/alliances/${id}` : null);

export default async function RankingPage({ params, searchParams }: { params: Promise<{ board: string }>; searchParams: Promise<{ period?: string; periodKey?: string }> }) {
  const { board } = await params;
  const sp = await searchParams;
  const m = getMessages(await getLocale());
  const r = m.rankingsPage, u = m.pagesUi;
  const period = (PERIODS as readonly string[]).includes(sp.period ?? "") ? (sp.period as (typeof PERIODS)[number]) : "all";
  const periodKey = period !== "all" && typeof sp.periodKey === "string" && /^[A-Za-z0-9-]{1,20}$/.test(sp.periodKey) ? sp.periodKey : undefined;
  let res;
  try { res = await getRanking(board, { period, periodKey, limit: 100 }); }
  catch (e) {
    // A board that carries only a current standing rejects every period it does not have. Ask it for its own default
    // before giving up, so a tab never lands on an error page for a period the board simply does not publish.
    try { res = await getRanking(board, { limit: 100 }); } catch { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  }
  /** The periods this board actually publishes, straight from the API: offering one it does not have is what broke the tabs. */
  const boardPeriods = (Array.isArray(res.board.periods) ? (res.board.periods as string[]) : []).filter((p) => (PERIODS as readonly string[]).includes(p));
  const shownPeriods = boardPeriods;
  const activePeriod = typeof res.period === "string" ? res.period : shownPeriods[0] ?? "all";
  const boards = await getGameLeaderboards().then((b) => b.rows).catch(() => []);
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);
  const label = boardLabel(board, typeof res.board.label === "string" ? res.board.label : null, d.locale);
  const grain = typeof res.board.grain === "string" ? res.board.grain : null;
  /** Board id prefixes carry the subject: player* = players, mu* = units, country* = countries, alliance* = alliances. */
  const groupOf = (id: string) => (id.startsWith("player") ? "user" : id.startsWith("mu") ? "mu" : id.startsWith("country") ? "country" : id.startsWith("alliance") ? "alliance" : "other");
  const GROUP_LABEL: Record<string, string> = { user: m.nav.players, mu: m.nav.units, country: m.nav.countries, alliance: m.nav.alliances };
  const GROUP_ORDER = ["user", "mu", "country", "alliance", "other"];
  const grouped = GROUP_ORDER
    .map((key) => ({ key, label: GROUP_LABEL[key] ?? key, boards: boards.filter((b) => groupOf(b.id) === key) }))
    .filter((g) => g.boards.length > 0);
  const activeGroup = grouped.find((g) => g.key === groupOf(board)) ?? grouped[0] ?? null;
  const isNum = (v: string) => /^\d+$/.test(v);
  const num = (v: string) => (isNum(v) ? nf.format(BigInt(v)) : v);
  const leader = res.rows[0] && isNum(res.rows[0].value) ? BigInt(res.rows[0].value) : 0n;
  /** Share of the leader's value, only when both values are plain integers (never guessed for other formats). */
  const share = (v: string): number | null => (leader > 0n && isNum(v) ? Number((BigInt(v) * 100n) / leader) : null);

  const rows = res.rows;
  const hrefOf = (x: RankingRow) => link(x.subjectType, x.subjectId);
  const iconOf = (x: RankingRow): IconName => (x.subjectType === "mu" ? "unit" : x.subjectType === "alliance" ? "users" : "user");
  /** A ranking row carries no image for a unit, so the unit list (one cached request, every unit) supplies the crest. */
  const unitLogos = new Map<string, string>();
  if (groupOf(board) === "mu") {
    try { for (const un of (await getUnits()).units) if (un.logoSrc) unitLogos.set(un.id, un.logoSrc); } catch { /* the board still renders, without crests */ }
  }
  /**
   * The subject's own image: a country is its flag, a player is their avatar, a unit is its crest. Players and units carry
   * their country as a small flag on the corner of that image; countries need no second flag.
   */
  const SubjectMark = ({ x, size }: { x: RankingRow; size: number }) => {
    if (x.subjectType === "country") return <span className="lb-av lb-av-flag"><Flag id={x.subjectId} d={d} /></span>;
    const logo = x.avatarUrl ? null : (x.logoUrl ?? unitLogos.get(x.subjectId) ?? null);
    const icon: IconName = iconOf(x);
    const mark = x.avatarUrl
      ? <Avatar path={x.avatarUrl} size={size} d={d} icon={icon} />
      : logo
        ? <RemoteImage src={logo} size={size} round fallback={<span className="img img-round img-fallback" style={{ inlineSize: size, blockSize: size }}><Icon name={icon} size={Math.round(size * 0.6)} /></span>} />
        : <Avatar path={null} size={size} d={d} icon={icon} />;
    return <span className="lb-av">{mark}{x.countryId ? <span className="lb-avflag"><Flag id={x.countryId} d={d} /></span> : null}</span>;
  };

  return (
    <>
      <header className="lb-head">
        <span className="spy-label"><i aria-hidden="true" />{u.kicker.rankings}</span>
        <h1 className="spy-title">{r.title}</h1>
        <p className="spy-desc">{label}{grain ? ` · ${grain}` : ""}</p>
      </header>

      {grouped.length > 1 ? (
        <ScrollNav className="lb-groups" label={r.boards}>
          {grouped.map((g) => (
            <Link key={g.key} href={`/rankings/${encodeURIComponent(g.boards[0]!.id)}`} aria-current={g.key === groupOf(board) ? "page" : undefined}>{g.label}</Link>
          ))}
        </ScrollNav>
      ) : null}
      {activeGroup && activeGroup.boards.length > 1 ? (
        <ScrollNav className="lb-tabs" label={activeGroup.label}>
          {activeGroup.boards.map((b) => <Link key={b.id} href={`/rankings/${encodeURIComponent(b.id)}`} aria-current={b.id === board ? "page" : undefined}>{boardLabel(b.id, b.label, d.locale)}</Link>)}
        </ScrollNav>
      ) : null}

      <nav className="lb-periods" aria-label={r.period}>
        {shownPeriods.length > 1 ? shownPeriods.map((p) => <Link key={p} href={`/rankings/${encodeURIComponent(board)}${p === "all" ? "" : `?period=${p}`}`} aria-current={p === activePeriod ? "page" : undefined}>{r.periods[p as (typeof PERIODS)[number]]}</Link>) : null}
      </nav>

      {periodKey ? <p className="res-note">{m.rankingArchive.viewing.replace("{key}", periodKey)} <Link href={`/rankings/${encodeURIComponent(board)}/archive`}>{m.rankingArchive.backToArchive}</Link></p> : null}

      {rows.length === 0 ? <p className="empty-mini">{r.noRows}</p> : (
        <>
          <div className="lb-top">
            {rows.slice(0, 3).map((x) => {
              const href = hrefOf(x);
              const inner = (
                <>
                  <span className="lb-top-head">
                    <span className="lb-crown" data-rank={x.rank}>{x.rank}</span>
                    <SubjectMark x={x} size={44} />
                    <span className="lb-top-name" dir="auto" title={x.name}>{x.name}</span>
                  </span>
                  <span className="lb-top-foot"><b className="lb-top-val">{num(x.value)}</b></span>
                </>
              );
              return href ? <Link key={`${x.subjectType}-${x.subjectId}`} className="lb-topcard" data-rank={x.rank} href={href}>{inner}</Link>
                : <div key={`${x.subjectType}-${x.subjectId}`} className="lb-topcard" data-rank={x.rank}>{inner}</div>;
            })}
          </div>

          <div className="lb-cols" aria-hidden="true"><span>{r.rank}</span><span>{r.name}</span><span>{r.value}</span><span /></div>
          <ol className="lb-list" aria-label={label}>
            {rows.map((x) => {
              const href = hrefOf(x), sh = share(x.value);
              const id = <><SubjectMark x={x} size={34} /><span className="lb-name" dir="auto">{x.name}</span></>;
              return (
                <li key={`${x.subjectType}-${x.subjectId}`} data-rank={x.rank <= 3 ? x.rank : undefined}>
                  <span className="lb-rank">{x.rank}</span>
                  {href ? <Link className="lb-id" href={href} title={x.name}>{id}</Link> : <span className="lb-id" title={`${x.name} · ${u.unlinked}`}>{id}</span>}
                  <span className="lb-val">{num(x.value)}</span>
                  {sh !== null ? <span className="lb-share" role="img" aria-label={`${sh}% ${u.vsLeader}`}><span style={{ inlineSize: `${Math.max(1, sh)}%` }} /></span> : <span />}
                </li>
              );
            })}
          </ol>
          <p className="hint">{r.valueNote} · {nf.format(rows.length)} {u.entries}</p>
        </>
      )}
      <Provenance meta={res.meta} m={m} />
    </>
  );
}
