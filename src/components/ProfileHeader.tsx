import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import type { Display } from "@/features/entities/display";
import { countryName } from "@/features/entities/display";
import { Flag } from "@/features/entities/entities";

export interface HeadCrumb { href: string; label: ReactNode }
/** One figure in the inline INFORMATION row: a large number with its small label beside it. */
export interface ProfileStat { label: string; value: ReactNode; hint?: ReactNode; tone?: "sec" | "good" | "bad" | "war" | "eco" | "hybrid"; href?: string; icon?: IconName; /** Figures on the same row number sit on one line; default 1. */ row?: number }
/** A small icon-and-number badge beside the pin control, e.g. the headquarters and dormitory levels. */
export interface HeadMini { icon: IconName; value: ReactNode; title: string; /** What opening the badge reveals: the building's own figures. */ facts?: { label: string; value: ReactNode }[] }

/**
 * Profile header shared by every entity page (unit, player, country, alliance, party, company, region).
 *
 * The shape follows the reference site: nothing sits in a card. The pin control sits above the image, the image on the
 * left, and everything else in one block to its right - the type of entity in micro caps, the name at display size, the
 * context line, then INFORMATION with one inline row of large numbers and small labels. Tabs follow on their own rule.
 *
 * Every prop that can hold markup is a ReactNode, so a page may pass a node wherever it has one.
 */
export function ProfileHeader({
  crumbs, kicker, countryId, meta, image, imageFlag, title, description, owner, badges, mini, actions,
  infoLabel, stats, statsLabel, tabs, d,
}: {
  crumbs?: HeadCrumb[];
  kicker?: ReactNode;
  countryId?: string | null;
  /** Small pills that belong with the context line (status, join policy, region, rank). */
  meta?: ReactNode;
  image: ReactNode;
  /** A country is its flag, which keeps its 4:3 rectangle instead of the square identity tile. */
  imageFlag?: boolean;
  title: ReactNode;
  /** A plain-text line under the name; kept for pages that already pass one. */
  description?: string | null;
  /** Small, muted line under the name: the owner, the leader, the founder. */
  owner?: ReactNode;
  /** Chips that belong to the identity itself (item, status, rank). */
  badges?: ReactNode;
  mini?: HeadMini[];
  actions?: ReactNode;
  infoLabel?: ReactNode;
  stats?: ProfileStat[];
  statsLabel?: string;
  tabs?: ReactNode;
  /** Only needed when a country is named; pages that do not pass it still render. */
  d?: Display;
}) {
  const shown = (stats ?? []).filter((x) => x.value !== null && x.value !== undefined && x.value !== "");
  const hasContext = Boolean((countryId && d) || meta);
  return (
    <header className="phead">
      {crumbs && crumbs.length > 0 ? (
        <nav className="phead-crumbs" aria-label={typeof kicker === "string" ? kicker : undefined}>
          {crumbs.map((c, i) => (
            <span key={c.href}>
              {i > 0 ? <span aria-hidden="true">/</span> : null}
              <Link href={c.href}>{c.label}</Link>
            </span>
          ))}
        </nav>
      ) : null}

      <div className="phead-main">
        <div className="phead-tools">
          {actions}
          {mini && mini.length > 0 ? (
            <span className="phead-minis">
              {mini.map((b) => b.facts && b.facts.length > 0 ? (
                <details className="pmini" key={b.title}>
                  <summary title={b.title}><Icon name={b.icon} size={13} /><b>{b.value}</b></summary>
                  <div className="pmini-pop">
                    <span className="pmini-title">{b.title}</span>
                    <dl>
                      {b.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                    </dl>
                  </div>
                </details>
              ) : (
                <span className="pmini" key={b.title} title={b.title}><Icon name={b.icon} size={13} /><b>{b.value}</b></span>
              ))}
            </span>
          ) : null}
        </div>

        <div className="phead-img" data-flag={imageFlag ? "true" : undefined}>{image}</div>

        <div className="phead-id">
          {kicker ? <span className="phead-kicker">{kicker}</span> : null}
          {hasContext ? (
            <p className="phead-context">
              {countryId && d ? <><Flag id={countryId} d={d} /><span className="phead-cname">{countryName(countryId, d.dir)}</span></> : null}
              {meta}
            </p>
          ) : null}
          <h1 className="spy-title" title={typeof title === "string" ? title : undefined}>{title}</h1>
          {badges ? <div className="phead-badges">{badges}</div> : null}
          {owner ? <div className="phead-owner">{owner}</div> : null}
          {description ? <p className="phead-desc" dir="auto">{description}</p> : null}
        </div>

        {shown.length > 0 ? (
          <div className="phead-info">
            {infoLabel ? <span className="phead-kicker">{infoLabel}</span> : null}
            {[...new Set(shown.map((x) => x.row ?? 1))].sort((a, b) => a - b).map((row) => (
            <div className="phead-stats" aria-label={row === 1 ? statsLabel : undefined} key={`row-${row}`}>
              {shown.filter((x) => (x.row ?? 1) === row).map((x) => {
                const body = (
                  <>
                    <b>{x.value}</b>
                    <span>{x.icon ? <Icon name={x.icon} size={14} /> : null}{x.label}</span>
                    {x.hint ? <small>{x.hint}</small> : null}
                  </>
                );
                return x.href
                  ? <Link className="phead-stat" key={x.label} data-tone={x.tone} href={x.href}>{body}</Link>
                  : <span className="phead-stat" key={x.label} data-tone={x.tone}>{body}</span>;
              })}
            </div>
            ))}
          </div>
        ) : null}
      </div>

      {tabs ? <div className="phead-tabs">{tabs}</div> : null}
    </header>
  );
}
