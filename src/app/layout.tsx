import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import { AppShell, type NavGroup } from "@/components/AppShell";
import { EnvBadge } from "@/components/EnvBadge";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { Logo } from "@/components/Logo";
import { SearchBox } from "@/features/search/SearchBox";
import { SiteFooter } from "@/components/SiteFooter";
import { SupportNudge } from "@/components/SupportNudge";
import teaGlass from "../../tea-glass.png";
import { SUPPORT_URL } from "@/lib/support";
import { PinMenu } from "@/features/pins/PinMenu";
import { dirOf, getLocale, getMessages } from "@/i18n";
import { diagnosticsEnabled } from "@/lib/diagnostics/probe";
import "./globals.css";
import "@/styles/polish.css";
import "@/styles/spy.css";
import "@/styles/support.css";

/** The reference site sets its figures in Geist (Google Fonts, OFL) with tabular figures; we use the same face for numerals. */
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

/**
 * Arabic face, served from this deployment (no external font CDN): IBM Plex Sans Arabic (OFL), a technical sans with
 * even, compact letterforms that hold up at table and label sizes. The files are the Arabic and Latin subsets of
 * weights 400/500/600/700; Latin is included so numbers and Latin words inside an Arabic page keep the same face.
 */
const arabic = localFont({
  // One file per weight, Arabic subset. Latin glyphs inside an Arabic page fall through to the stack below the face.
  src: [
    { path: "./fonts/ibm-plex-sans-arabic-400-arabic.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-500-arabic.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-600-arabic.woff2", weight: "600", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-700-arabic.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "NationScope", template: "%s · NationScope" },
  description: "Independent analytics for Age of Nations",
};
export const viewport: Viewport = { themeColor: "#0a0f1a", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const m = getMessages(locale);
  const n = m.nav;
  const groups: NavGroup[] = [
    { title: n.world, items: [
      { href: "/countries", label: n.countries, icon: "flag" },
      { href: "/countries/compare", label: n.countryCompare, icon: "scale" },
      { href: "/countries/damage", label: n.damagePerCitizen, icon: "war" },
      { href: "/alliances", label: n.alliances, icon: "shield" },
      { href: "/regions", label: n.regions, icon: "map" },
      { href: "/history", label: n.history, icon: "clock" },
      { href: "/map", label: m.mapPage.title, icon: "map" },
      { href: "/articles", label: n.articles, icon: "news" },
      { href: "/rankings/playerDamage", label: n.rankingDamage, icon: "trophy" },
      { href: "/game", label: n.game, icon: "tool" },
      ...(diagnosticsEnabled() ? [{ href: "/diagnostics", label: n.diagnostics, icon: "bug" as const }] : []),
    ] },
    { title: n.politics, items: [
      { href: "/diplomacy", label: n.diplomacy, icon: "globe" },
      { href: "/parties", label: n.politicalParties, icon: "users" },
      { href: "/laws", label: n.laws, icon: "contract" },
    ] },
    { title: n.military, items: [
      { href: "/units", label: n.units, icon: "unit" },
      { href: "/battles", label: n.battles, icon: "battle" },
      { href: "/wars", label: n.wars, icon: "war" },
      { href: "/tournaments", label: n.tournaments, icon: "trophy" },
      { href: "/contracts", label: n.contracts, icon: "contract" },
      { href: "/tools/build-optimizer", label: n.planner, icon: "tool" },
    ] },
    // One entry per economy page. Every other view is a tab inside one of these four, and the pages the menu used to
    // reach directly (the engine, the market and its spread) sit under the market tab of the overview.
    { title: n.economy, items: [
      { href: "/economy", label: n.economyOverview, icon: "trend" },
      { href: "/economy/equipment", label: n.equipment, icon: "box" },
      { href: "/economy/jobs", label: n.jobs, icon: "briefcase" },
      { href: "/economy/companies", label: n.companies, icon: "briefcase" },
    ] },
  ];
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${geist.variable} ${arabic.variable}`}>
      <body>
        <AppShell
          groups={groups}
          labels={m.shell}
          navLabel={n.label}
          brand={<Link href="/" className="brand" aria-label={m.brand}><Logo /></Link>}
          search={<SearchBox labels={m.search} />}
          foot={<EnvBadge labels={m.common.environment} />}
          siteFooter={<SiteFooter labels={m.support} />}
          tools={
            <>
              <a className="tn-tea" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
                <img src={teaGlass.src} alt="" width={12} height={15} />
                <span>{m.support.cta}</span>
              </a>
              <PinMenu labels={m.pins} />
              <LocaleSwitcher current={locale} label={m.common.language} otherLabel={m.common.otherLanguage} />
              <EnvBadge labels={m.common.environment} />
            </>
          }
        >
          {children}
        </AppShell>
        <SupportNudge labels={m.support} />
      </body>
    </html>
  );
}
