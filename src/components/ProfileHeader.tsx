import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import type { Display } from "@/features/entities/display";
import { countryName } from "@/features/entities/display";
import { Flag } from "@/features/entities/entities";

export interface HeadCrumb { href: string; label: string }
/** One figure in the inline INFORMATION row: a large number with its small label beside it. */
export interface HeadStat { label: string; value: ReactNode; tone?: "sec" | "good" | "bad"; href?: string; icon?: IconName }
/** A small icon-and-number badge beside the pin control, e.g. the headquarters and dormitory levels. */
export interface HeadMini { icon: IconName; value: ReactNode; title: string }

/**
 * Profile header shared by every entity page (unit, player, country, alliance, party).
 *
 * The shape follows the reference site: nothing sits in a card. The pin control sits above the image, the image on the
 * left, and everything else in one block to its right - the type of entity in micro caps, the name at display size, the
 * context line, then INFORMATION with one inline row of large numbers and small labels. Tabs follow on their own rule.
 */
export function ProfileHeader({ crumbs, kicker, countryId, meta, image, imageFlag, title, owner, mini, actions, infoLabel, stats, tabs, d }: {
  crumbs?: HeadCrumb[];
  kicker: string;
  countryId?: string | null;
  /** Small pills that belong with the context line (status, join policy, region, rank). */
  meta?: ReactNode;
  image: ReactNode;
  /** A country is its flag, which keeps its 4:3 rectangle instead of the square identity tile. */
  imageFlag?: boolean;
  title: ReactNode;
  /** Small, muted line under the name: the owner, the leader, the founder. */
  owner?: ReactNode;
  mini?: HeadMini[];
  actions?: ReactNode;
  infoLabel?: string;
  stats?: HeadStat[];
  tabs?: ReactNode;
  d: Display;
}) {
  const shown = (stats ?? []).filter((x) => x.value !== null && x.value !== undefined && x.value !== "");
  return (
    <header className="phead">
      {crumbs && crumbs.length > 0 ? (
        <nav className="phead-crumbs" aria-label={kicker}>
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
              {mini.map((b) => <span className="pmini" key={b.title} title={b.title}><Icon name={b.icon} size={13} /><b>{b.value}</b></span>)}
            </span>
          ) : null}
        </div>

        <div className="phead-img" data-flag={imageFlag ? "true" : undefined}>{image}</div>

        <div className="phead-id">
          <span className="phead-kicker">{kicker}</span>
          {countryId || meta ? (
            <p className="phead-context">
              {countryId ? <><Flag id={countryId} d={d} /><span className="phead-cname">{countryName(countryId, d.dir)}</span></> : null}
              {meta}
            </p>
          ) : null}
          <h1 className="spy-title">{title}</h1>
          {owner ? <div className="phead-owner">{owner}</div> : null}
          {shown.length > 0 ? (
            <>
              {infoLabel ? <span className="phead-kicker phead-infolabel">{infoLabel}</span> : null}
              <div className="phead-stats">
                {shown.map((x) => {
                  const body = <><b>{x.value}</b><span>{x.icon ? <Icon name={x.icon} size={12} /> : null}{x.label}</span></>;
                  return x.href
                    ? <Link className="phead-stat" key={x.label} data-tone={x.tone} href={x.href}>{body}</Link>
                    : <span className="phead-stat" key={x.label} data-tone={x.tone}>{body}</span>;
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {tabs ? <div className="phead-tabs">{tabs}</div> : null}
    </header>
  );
}
