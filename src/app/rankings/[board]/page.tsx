import Link from "next/link";
import { ScrollNav } from "@/components/ScrollNav";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Provenance } from "@/components/Provenance";
import { Avatar, CountryBadge } from "@/features/entities/entities";
import { getDisplay } from "@/features/entities/display.server";
import { boardLabel } from "@/features/rankings/boardLabels";
import { getLocale, getMessages } from "@/i18n";
import { getGameLeaderboards, getRanking } from "@/lib/data/world";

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
  try { res = await getRanking(board, { period, periodKey, limit: 100 }); } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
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
  const hrefOf = (x: (typeof rows)[number]) => link(x.subjectType, x.subjectId);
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
        {PERIODS.map((p) => <Link key={p} href={`/rankings/${encodeURIComponent(board)}${p === "all" ? "" : `?period=${p}`}`} aria-current={p === period ? "page" : undefined}>{r.periods[p]}</Link>)}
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
                    <span className="lb-crown" data-rank={x.rank} aria-hidden="true"><Icon name={x.rank === 1 ? "crown" : x.rank === 2 ? "medal" : "award"} size={14} /></span>
                    <Avatar path={x.avatarUrl} d={d} icon={x.subjectType === "user" ? "user" : "flag"} size={36} />
                    <span className="lb-top-name" dir="auto" title={x.name}>{x.name}</span>
                  </span>
                  <span className="lb-top-foot">
                    {x.countryId ? <CountryBadge id={x.countryId} d={d} link={false} /> : <span />}
                    <b className="lb-top-val">{num(x.value)}</b>
                  </span>
                </>
              );
              return href ? <Link key={`${x.subjectType}-${x.subjectId}`} className="lb-topcard" data-rank={x.rank} href={href}>{inner}</Link>
                : <div key={`${x.subjectType}-${x.subjectId}`} className="lb-topcard" data-rank={x.rank}>{inner}</div>;
            })}
          </div>

          <div className="lb-cols" aria-hidden="true"><span>{r.rank}</span><span>{r.name}</span><span>{r.country}</span><span>{r.value}</span><span /></div>
          <ol className="lb-list" aria-label={label}>
            {rows.map((x) => {
              const href = hrefOf(x), sh = share(x.value);
              const id = <><Avatar path={x.avatarUrl} d={d} icon={x.subjectType === "user" ? "user" : "flag"} size={26} /><span className="lb-name" dir="auto">{x.name}</span></>;
              return (
                <li key={`${x.subjectType}-${x.subjectId}`} data-rank={x.rank <= 3 ? x.rank : undefined}>
                  <span className="lb-rank">{x.rank}</span>
                  {href ? <Link className="lb-id" href={href} title={x.name}>{id}</Link> : <span className="lb-id" title={`${x.name} · ${u.unlinked}`}>{id}</span>}
                  {x.countryId ? <CountryBadge id={x.countryId} d={d} link={false} /> : <span />}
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
