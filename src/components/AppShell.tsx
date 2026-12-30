"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { Messages } from "@/i18n/messages";
import { Icon, type IconName } from "./Icon";

export interface NavItem { href: string; label: string; icon: IconName }
export interface NavGroup { title: string; items: NavItem[] }

interface Props {
  groups: NavGroup[];
  labels: Messages["shell"];
  navLabel: string;
  brand: ReactNode;
  tools: ReactNode;
  search: ReactNode;
  foot?: ReactNode;
  /** Rendered under the page content, inside the content column: the site footer. */
  siteFooter?: ReactNode;
  children: ReactNode;
}

/** Section accent for the flat surface layer: one colour per part of the site. */
export function accentOf(path: string): "country" | "unit" | "player" | "party" {
  if (path.startsWith("/parties")) return "party";
  if (path.startsWith("/units") || path.startsWith("/wars") || path.startsWith("/battles") || path.startsWith("/tournaments") || path.startsWith("/contracts") || path.startsWith("/tools")) return "unit";
  if (path.startsWith("/players") || path.startsWith("/laws") || path.startsWith("/economy") || path.startsWith("/market") || path.startsWith("/companies") || path.startsWith("/company-stats") || path.startsWith("/jobs") || path.startsWith("/equipment") || path.startsWith("/rankings")) return "player";
  return "country";
}

export function isActive(path: string, href: string): boolean {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

/**
 * Top navigation shell: brand, one dropdown per section, search in the middle, tools on the right.
 * Below 64rem the dropdowns collapse into a single menu button that opens a full-height panel with the same groups.
 */
export function AppShell({ groups, labels, navLabel, brand, tools, search, foot, siteFooter, children }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => { setOpen(null); setMenu(false); }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setMenu(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    document.body.dataset.drawer = menu ? "open" : "closed";
    return () => { document.body.dataset.drawer = "closed"; };
  }, [menu]);

  const section = groups.find((g) => g.items.some((it) => isActive(path, it.href)))?.title ?? "";

  return (
    <div className="shell" data-menu={menu ? "open" : "closed"}>
      <a className="skip" href="#content">{labels.skip}</a>
      <header className="topnav">
        <div className="tn-brand">{brand}</div>
        <nav className="tn-nav" aria-label={navLabel}>
          {groups.map((g) => {
            const isOpen = open === g.title;
            const active = g.title === section;
            return (
              <div key={g.title} className="tn-item" data-open={isOpen} data-active={active}>
                <button
                  type="button"
                  className="tn-btn"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => setOpen(isOpen ? null : g.title)}
                  onMouseEnter={() => setOpen(g.title)}
                >
                  {g.title}
                  <Icon name="chevronr" size={13} />
                </button>
                <div className="tn-menu" role="menu" onMouseLeave={() => setOpen(null)}>
                  <ul>
                    {g.items.map((it) => (
                      <li key={it.href}>
                        <Link href={it.href} role="menuitem" data-active={isActive(path, it.href)} aria-current={isActive(path, it.href) ? "page" : undefined}>
                          <Icon name={it.icon} size={16} />
                          <span>{it.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </nav>
        <div className="tn-search">{search}</div>
        <div className="tn-tools">
          {tools}
          <button type="button" className="icon-btn tn-burger" onClick={() => setMenu(true)} aria-label={labels.openMenu} aria-expanded={menu} aria-controls="tn-mobile">
            <Icon name="menu" />
          </button>
        </div>
      </header>

      <div className="tn-mobile" id="tn-mobile" data-open={menu}>
        <div className="tn-mobile-head">
          <span className="side-title">{labels.menu ?? "Menu"}</span>
          <button type="button" className="icon-btn" onClick={() => setMenu(false)} aria-label={labels.closeMenu}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={navLabel}>
          {groups.map((g) => (
            <section key={g.title} className="tn-mobile-group">
              <h2 className="side-title">{g.title}</h2>
              <ul>
                {g.items.map((it) => (
                  <li key={it.href}>
                    <Link href={it.href} data-active={isActive(path, it.href)} aria-current={isActive(path, it.href) ? "page" : undefined} onClick={() => setMenu(false)}>
                      <Icon name={it.icon} size={17} />
                      <span>{it.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        {foot ? <div className="tn-mobile-foot">{foot}</div> : null}
      </div>
      <div className="scrim" data-open={menu} onClick={() => setMenu(false)} aria-hidden="true" />

      <div className="shell-main">
        <main id="content" className="spy" data-sec={accentOf(path)}>{children}</main>
        {siteFooter ?? null}
      </div>
    </div>
  );
}
