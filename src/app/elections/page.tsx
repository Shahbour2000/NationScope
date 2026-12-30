import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PageHero } from "@/components/PageHero";
import { Provenance } from "@/components/Provenance";
import { countryName } from "@/features/entities/display";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale, getMessages } from "@/i18n";
import { getElectionDetail } from "@/lib/data/politics-detail";
import { getHistoryByType } from "@/lib/data/world";
import { readCandidates, voteSharePct, type ElectionDetail } from "@/lib/domain/election-detail";
import { humanizeCode } from "@/lib/format";

export const dynamic = "force-dynamic";
const safe = (v: string) => /^[A-Za-z0-9_-]{1,80}$/.test(v);
/** How many elections the index opens with. Each one is a request, so the list stays small and links to the full page. */
const SHOWN = 10;

/** A candidate's name as a link to their profile; falls back to plain text when the id is not usable. */
function Cand({ c }: { c: { userId: string; username: string } }) {
  return safe(c.userId) ? <Link href={`/players/${encodeURIComponent(c.userId)}`}>{c.username}</Link> : <>{c.username}</>;
}

export default async function ElectionsIndex() {
  const m = getMessages(await getLocale());
  const t = m.electionsIndex;
  const d = await getDisplay();
  const nf = new Intl.NumberFormat(d.nl);

  // The world feed carries every closed election; the detail endpoint carries the candidates and the votes.
  const hist = await getHistoryByType("election").catch(() => null);
  const ids = [...new Set((hist?.rows ?? []).map((h) => (h.link ?? "").split("/").filter(Boolean).pop() ?? "").filter(safe))].slice(0, SHOWN);
  const fetched = await Promise.all(ids.map((id) => getElectionDetail(id).then((r) => r.election).catch(() => null)));
  const elections = fetched.filter((e): e is ElectionDetail => !!e);

  const title = (e: ElectionDetail) => (e.kind && (m.electionPage.kind as Record<string, string>)[e.kind]) || e.label || (e.kind ? humanizeCode(e.kind) : e.id);

  return (
    <>
      <PageHero icon="scale" kicker={t.kicker} title={t.title} sub={t.note} />
      {elections.length === 0 ? <p className="empty-mini">{t.none}</p> : (
        <div className="eclist">
          {elections.map((e) => {
            const { rows } = readCandidates(e);
            const winners = rows.filter((c) => c.elected);
            const visible = rows.filter((c) => !c.withdrawn && !c.disqualified).slice(0, 6);
            // The phone row carries the whole election in two lines: what it was, how it ended, when, and who led it.
            const statusText = e.status ? (m.electionPage.status as Record<string, string>)[e.status] ?? humanizeCode(e.status) : "";
            // The closing date as three explicit parts: day, month, year. One formatted string lets the bidi algorithm
            // reorder the number against the month, which reads as a scrambled date in Arabic.
            const when = e.finishedAt
              ? [new Intl.DateTimeFormat(d.nl, { day: "numeric" }), new Intl.DateTimeFormat(d.nl, { month: "long" }), new Intl.DateTimeFormat(d.nl, { year: "numeric" })]
                .map((f) => f.format(new Date(e.finishedAt as string)))
              : null;
            const leadC = winners[0] ?? visible[0];
            const leadShare = leadC ? voteSharePct(leadC, e) : null;
            const lead = leadC ? `${leadC.username}${leadShare != null ? ` · ${leadShare}%` : ""}` : e.partyName ?? "";
            return (
              <section className="scard ecard" key={e.id} aria-label={title(e)}>
                <input type="checkbox" id={`ec-${e.id}`} className="ec-toggle" />
                <label htmlFor={`ec-${e.id}`} className="ec-row">
                  <span className="ec-row-main" dir="auto">
                    {title(e)}
                    {e.countryId ? <><span className="ec-sep" aria-hidden="true">·</span><small>{countryName(e.countryId, d.dir)}</small></> : null}
                  </span>
                  <span className="ec-row-meta">
                    {statusText ? <span className="ec-pill">{statusText}</span> : null}
                    {when ? <time className="ec-row-when" dateTime={e.finishedAt ?? undefined}>{when.map((part) => <bdi key={part}>{part}</bdi>)}</time> : null}
                  </span>
                  <span className="ec-row-lead"><bdi>{lead}</bdi></span>
                </label>
                <div className="ec-body">
                <h2 className="scard-h">
                  <span><Icon name="scale" size={14} />{title(e)}{e.countryId && safe(e.countryId) ? <small><Link href={`/countries/${encodeURIComponent(e.countryId)}`}>{countryName(e.countryId, d.dir)}</Link></small> : null}</span>
                  <Link href={`/elections/${encodeURIComponent(e.id)}`}>{t.details}</Link>
                </h2>
                <p className="sec-note">{e.partyName ? `${t.party}: ${e.partyName}` : e.status ? (m.electionPage.status as Record<string, string>)[e.status] ?? humanizeCode(e.status) : ""}</p>
                <dl className="kvg">
                  {e.seats != null ? <div><dt>{t.seats}</dt><dd>{nf.format(e.seats)}</dd></div> : null}
                  {e.ballotsCast != null ? <div><dt>{t.ballots}</dt><dd>{nf.format(e.ballotsCast)}</dd></div> : null}
                  <div><dt>{t.candidates}</dt><dd>{nf.format(rows.length)}</dd></div>
                  {e.finishedAt ? <div className="ec-dup"><dt>{t.closed}</dt><dd><time dateTime={e.finishedAt}>{new Date(e.finishedAt).toLocaleDateString(d.nl, { year: "numeric", month: "short", day: "numeric" })}</time></dd></div> : null}
                </dl>
                {winners.length ? <p className="eclist-win">{t.winner}: <b>{winners.map((c, i) => <span key={c.id}>{i > 0 ? ", " : ""}<Cand c={c} /></span>)}</b></p> : null}
                {visible.length ? (
                  <ul className="eclist-votes">
                    {visible.map((c) => {
                      const share = voteSharePct(c, e);
                      return (
                        <li key={c.id}>
                          <span className="ecname" dir="auto"><Cand c={c} /></span>
                          <span className="ecbar" aria-hidden="true"><i style={{ inlineSize: `${share ?? 0}%` }} /></span>
                          <b>{c.votes != null ? nf.format(c.votes) : "—"}</b>
                          {share != null ? <small>{share}%</small> : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
                {e.tallyHidden || e.ballotsCast == null ? <p className="hint">{t.noVotes}</p> : null}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {hist ? <Provenance meta={hist.meta} m={m} /> : null}
    </>
  );
}
