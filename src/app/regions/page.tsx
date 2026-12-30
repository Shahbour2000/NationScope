import Link from "next/link";
import { ApiErrorState } from "@/components/ApiErrorState";
import { Icon } from "@/components/Icon";
import { Pager } from "@/components/Pager";
import { Provenance } from "@/components/Provenance";
import { countryName, itemName, type Display } from "@/features/entities/display";
import { getDisplay } from "@/features/entities/display.server";
import { Flag, RegionLink } from "@/features/entities/entities";
import { parseOffset } from "@/features/explorer/catalog";
import { pageOf, REGION_PAGE_SIZE, summarize } from "@/features/regions/analyze";
import { getLocale, getMessages } from "@/i18n";
import { getRegionsMap } from "@/lib/data/world";
import { formatDuration } from "@/lib/format";
import s from "./regions.module.css";
import { BannerIcon, PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";
const LIMIT = 8;
const safe = (v: string) => /^[A-Za-z0-9_-]{1,80}$/.test(v);

function Country({ id, d, link = true }: { id: string; d: Display; link?: boolean }) {
  const body = <><Flag id={id} d={d} /><span dir="auto">{countryName(id, d.dir)}</span></>;
  return link && safe(id) ? <Link className={s.mini} href={`/countries/${encodeURIComponent(id)}`}>{body}</Link> : <span className={s.mini}>{body}</span>;
}

/** First rows always visible, the rest behind a native <details> so there is no client JS and nothing is hidden for good. */
function Rows({ rows, showAll }: { rows: React.ReactNode[]; showAll: string }) {
  const head = rows.slice(0, LIMIT), tail = rows.slice(LIMIT);
  return (
    <ul className={s.list}>
      {head}
      {tail.length > 0 && <li style={{ padding: 0, display: "block" }}><details className={s.more}><summary>{showAll}</summary><ul className={s.list} style={{ border: 0, borderRadius: 0 }}>{tail}</ul></details></li>}
    </ul>
  );
}

export default async function RegionsPage({ searchParams }: { searchParams: Promise<{ offset?: string }> }) {
  const m = getMessages(await getLocale());
  const t = m.regionsPage;
  const offset = parseOffset((await searchParams).offset);
  let res;
  try { res = await getRegionsMap(); } catch (e) { return <><h1>{t.title}</h1><ApiErrorState error={e} retryLabel={m.common.retry} /></>; }
  const d = await getDisplay();
  const nowMs = Date.now();
  const nf = new Intl.NumberFormat(d.nl);
  const sum = summarize(res.regions, res.battles, nowMs);
  // Occupied regions are the only list that grows without limit (583 of them when this was measured), so they are
  // paged instead of shipped whole: one render stays bounded however large the world gets.
  const occupiedPage = pageOf(sum.occupied, offset);
  const maxControl = sum.byCountry[0]?.[1] ?? 1;
  const all = (n: number) => t.showAll.replace("{n}", nf.format(n));
  const deposits = sum.deposits.map((r) => (
    <li key={r.id}>
      <span className={s.bonus}>+{nf.format(r.deposit?.bonusPercent ?? 0)}%</span>
      <span className={s.grow}><b>{itemName(r.deposit?.type ?? "", d)}</b> <span className={s.dim}>· <RegionLink id={r.id} d={d} /></span></span>
      {r.countryId && <Country id={r.countryId} d={d} />}
      {r.deposit?.endsAt && <span className={s.dim}>{formatDuration(Date.parse(r.deposit.endsAt) - nowMs, d.m.time)} {t.left}</span>}
    </li>
  ));
  const fronts = res.battles.map((b) => (
    <li key={b.id}>
      <span className={s.grow}>{b.regionId ? <Link href={`/battles/${encodeURIComponent(b.id)}`}>{<RegionLink id={b.regionId} d={d} link={false} />}</Link> : "—"} <span className={s.dim}>· {b.type ? (d.m.t.battleType as Record<string, string>)[b.type] ?? b.type : ""}</span></span>
      {b.attackerCountryId && <Country id={b.attackerCountryId} d={d} />}
      <Icon name="chevronr" size={12} />
      {b.defenderCountryId && <Country id={b.defenderCountryId} d={d} />}
    </li>
  ));
  const occupied = occupiedPage.map((r) => (
    <li key={r.id}>
      <span className={s.grow}><RegionLink id={r.id} d={d} /></span>
      {r.countryId && <span className={s.dim}>{t.heldBy}</span>}
      {r.countryId && <Country id={r.countryId} d={d} />}
      {r.coreCountryId && <><span className={s.dim}>· {t.coreOf}</span><Country id={r.coreCountryId} d={d} /></>}
    </li>
  ));
  const control = sum.byCountry.slice(0, 12).map(([cid, n]) => (
    <div key={cid} className={s.bar}>
      {safe(cid) ? <Link href={`/countries/${encodeURIComponent(cid)}`} style={{ textDecoration: "none", color: "#e6ebf7" }}><Country id={cid} d={d} link={false} /></Link> : <Country id={cid} d={d} link={false} />}
      <span className={s.track}><i style={{ inlineSize: `${(n / maxControl) * 100}%` }} /></span>
      <b>{nf.format(n)}</b>
    </div>
  ));
  return (
    <>
      <PageBanner badge={<BannerIcon name="map" />}
        label={m.nav.regions}
        title={t.title}
        desc={t.intro}
      />
      <div className={s.kpis}>
        <div><b>{nf.format(res.regions.length)}</b><span>{t.regions}</span></div>
        <div><b>{nf.format(sum.occupied.length)}</b><span>{t.occupied}</span></div>
        <div><b>{nf.format(sum.deposits.length)}</b><span>{t.deposits}</span></div>
        <div><b>{nf.format(sum.underAttack)}</b><span>{t.underAttack}</span></div>
      </div>
      <div className={s.cols}>
        <section className={s.sec}><h2>{t.depositsTitle} <small>{nf.format(deposits.length)}</small></h2>{deposits.length ? <Rows rows={deposits} showAll={all(deposits.length)} /> : <p className={s.empty}>{t.none}</p>}</section>
        <section className={s.sec}><h2>{t.frontTitle} <small>{nf.format(fronts.length)}</small></h2>{fronts.length ? <Rows rows={fronts} showAll={all(fronts.length)} /> : <p className={s.empty}>{t.none}</p>}</section>
        <section className={s.sec}>
          <h2>{t.occupiedTitle} <small>{nf.format(sum.occupied.length)}</small></h2>
          {occupied.length ? <ul className={s.list}>{occupied}</ul> : <p className={s.empty}>{t.none}</p>}
          {sum.occupied.length > REGION_PAGE_SIZE
            ? <Pager basePath="/regions" offset={offset} pageSize={REGION_PAGE_SIZE} rowCount={occupied.length} prev={m.explorer.prev} next={m.explorer.next} />
            : null}
        </section>
        <section className={s.sec}><h2>{t.controlTitle}</h2><div className={`${s.list} ${s.bars}`}>{control}</div></section>
      </div>
      <Provenance meta={res.meta} m={m} />
    </>
  );
}
