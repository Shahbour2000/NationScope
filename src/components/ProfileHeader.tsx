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
 * The shape is the reference site's: nothing sits in a card. The pin control and the small icon badges come first,
 * then the country line in micro caps, then the image with the name at display size beside it, then the owner in small
 * muted type. The right side carries INFORMATION and one inline row of large-number / small-label figures separated by
 * spacing alone. Tabs sit directly under the block with an underline and no container.
 */
export function ProfileHeader({ crumbs, kicker, countryId, meta, image, imageFlag, title, owner, mini, actions, infoLabel, stats, tabs, d }: {
  crumbs?: HeadCrumb[];
  /** The line above the name: a plain label, or JSX when the page puts flags and links in it. */
  kicker: ReactNode;
  countryId?: string | null;
  /** Small pills that belong with the country line (status, join policy, region). */
  meta?: ReactNode;
  image: ReactNode;
  /** A country is its flag, which keeps its 4:3 rectangle instead of the square identity tile. */
  imageFlag?: boolean;
  title: ReactNode;
  /** Small, muted line under the name: the owner, the ruler, the founder. */
  owner?: ReactNode;
  mini?: HeadMini[];
  actions?: ReactNode;
  infoLabel?: string;
  stats?: HeadStat[];
  tabs?: ReactNode;
  d: Display;
}) {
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
        <div className="phead-id">
          <div className="phead-tools">
            {actions}
            {mini && mini.length > 0 ? (
              <span className="phead-minis">
                {mini.map((b) => <span className="pmini" key={b.title} title={b.title}><Icon name={b.icon} size={13} /><b>{b.value}</b></span>)}
              </span>
            ) : null}
          </div>

          <p className="phead-country">
            <span className="phead-kicker">{kicker}</span>
            {countryId ? <><Flag id={countryId} d={d} /><span className="phead-cname">{countryName(countryId, d.dir)}</span></> : null}
            {meta}
          </p>

          <div className="phead-titlerow">
            <span className="phead-img" data-flag={imageFlag ? "true" : undefined}>{image}</span>
            <h1 className="spy-title">{title}</h1>
          </div>

          {owner ? <div className="phead-owner">{owner}</div> : null}
        </div>

        {stats && stats.some((x) => x.value !== null && x.value !== undefined && x.value !== "") ? <div className="phead-info">
          {infoLabel ? <span className="phead-kicker">{infoLabel}</span> : null}
          <div className="phead-stats">
            {stats.filter((x) => x.value !== null && x.value !== undefined && x.value !== "").map((x) => {
              const body = <><b>{x.value}</b><span>{x.icon ? <Icon name={x.icon} size={11} /> : null}{x.label}</span></>;
              return x.href
                ? <Link className="phead-stat" key={x.label} data-tone={x.tone} href={x.href}>{body}</Link>
                : <span className="phead-stat" key={x.label} data-tone={x.tone}>{body}</span>;
            })}
          </div>
        </div> : null}
      </div>

      {tabs ? <div className="phead-tabs">{tabs}</div> : null}
    </header>
  );
}
