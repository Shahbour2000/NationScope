import type { ReactNode } from "react";
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";

export interface Crumb { href: string; label: string }
export interface BannerInd { label: string; value: ReactNode; tone?: "sec" | "good" | "bad"; /** Optional icon shown before the label (Lucide, inherits colour). */ icon?: IconName; /** When set the whole indicator becomes a link (e.g. a filtered list of that group). */ href?: string }

/**
 * Page banner for the "spy" layout: breadcrumb, identity badge, uppercase kicker, title, one-line description,
 * actions, and a strip of indicators beside the name. Colours come from the section accent set on the `.spy`
 * wrapper (`data-sec`), so the same component reads cyan on a country, violet on a unit, magenta on a party.
 */
export function PageBanner({ crumbs, badge, flag, label, title, desc, actions, inds }: {
  crumbs?: Crumb[];
  badge: ReactNode;
  /** Flags keep their real 4:3 rectangle instead of the square identity tile. */
  flag?: boolean;
  label: string;
  title: ReactNode;
  desc?: ReactNode;
  actions?: ReactNode;
  inds?: BannerInd[];
}) {
  return (
    <header className="spy-banner">
      {crumbs && crumbs.length > 0 ? (
        <nav className="spy-crumbs" aria-label={label}>
          {crumbs.map((c, i) => (
            <span key={c.href} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
              {i > 0 ? <span aria-hidden="true">/</span> : null}
              <Link href={c.href}>{c.label}</Link>
            </span>
          ))}
        </nav>
      ) : null}
      <div className="spy-badge" data-flag={flag ? "true" : undefined} data-img={flag ? "true" : undefined}>{badge}</div>
      <div className="spy-id">
        <span className="spy-label"><i aria-hidden="true" />{label}</span>
        <h1 className="spy-title">{title}</h1>
        {desc ? <p className="spy-desc">{desc}</p> : null}
      </div>
      {inds && inds.length > 0 ? (
        <dl className="spy-inds">
          {inds.map((x) => {
            const body = (
              <>
                <span>{x.icon ? <Icon name={x.icon} size={12} /> : null}{x.label}</span>
                <b>{x.value}</b>
              </>
            );
            return x.href
              ? <Link className="spy-ind" key={x.label} data-tone={x.tone} data-link="true" href={x.href}>{body}</Link>
              : <div className="spy-ind" key={x.label} data-tone={x.tone}>{body}</div>;
          })}
        </dl>
      ) : null}
      {actions ? <div className="spy-actions">{actions}</div> : null}
    </header>
  );
}

/** Icon-only badge for pages whose identity is an icon rather than an image. */
export const BannerIcon = ({ name }: { name: IconName }) => <Icon name={name} size={26} />;
