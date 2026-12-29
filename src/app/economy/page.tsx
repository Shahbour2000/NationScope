import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/Icon";
import { PageHero, PanelSkeleton } from "@/components/PageHero";
import { ScrollNav } from "@/components/ScrollNav";
import { CompaniesSection, EconomyKpis, FloorSection, JobsSection, MarketSection, TradesSection } from "@/features/economy/sections";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

/**
 * The economy hub. Every section is still rendered on a wide screen, in the order it always had. On a phone five stacked
 * sections made a 5000px page, so there the same page carries a tab strip and shows one section at a time: nothing is
 * dropped, each section is one tap away, and the strip is the one the three economy pages already use.
 */
export default async function EconomyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const m = getMessages(await getLocale());
  const d = await getDisplay();
  const u = m.pagesUi;
  const tabs = [
    { key: "market", label: u.marketPulse },
    { key: "jobs", label: m.nav.jobs },
    { key: "companies", label: m.nav.companies },
    { key: "equipment", label: m.nav.equipment },
  ];
  const tab = tabs.some((t) => t.key === sp.tab) ? (sp.tab as string) : "market";
  return (
    <>
      <PageHero icon="chart" kicker={u.kicker.economy} title={m.economyPage.title} sub={u.sub.economy} />
      <Suspense fallback={null}><EconomyKpis d={d} m={m} /></Suspense>

      <ScrollNav className="tabs econ-tabs" label={m.economyPage.title}>
        {tabs.map((t) => (
          <Link key={t.key} className="tab" href={`/economy?tab=${t.key}`} aria-current={t.key === tab ? "page" : undefined}>{t.label}</Link>
        ))}
      </ScrollNav>

      <div className="econ-flow" data-tab={tab}>
        <div data-hub="market">
          <h2 className="sec-title"><Icon name="trend" size={20} />{u.marketPulse} · {u.labour}</h2>
        </div>
        {/* The two sections keep their side-by-side row on a wide screen; each one answers to its own tab on a phone. */}
        <div className="grid-2">
          <div data-hub="market"><Suspense fallback={<PanelSkeleton />}><MarketSection d={d} m={m} /></Suspense></div>
          <div data-hub="jobs"><Suspense fallback={<PanelSkeleton />}><JobsSection d={d} m={m} /></Suspense></div>
        </div>
        <div data-hub="market">
          <h2 className="sec-title"><Icon name="trend" size={20} />{m.economyPage.recentTrades}</h2>
          <Suspense fallback={<PanelSkeleton />}><TradesSection d={d} m={m} /></Suspense>
          {/* The market's own pages: they left the menu, so they are reachable from the tab that owns them. */}
          <nav className="econ-links" aria-label={m.nav.market}>
            <Link href="/market"><Icon name="chart" size={16} />{m.nav.market}</Link>
            <Link href="/market/spread"><Icon name="coins" size={16} />{m.nav.marketSpread}</Link>
            <Link href="/economy/engine"><Icon name="chart" size={16} />{m.nav.economyEngine}</Link>
          </nav>
        </div>
        <div data-hub="companies">
          <h2 className="sec-title"><Icon name="factory" size={20} />{u.production}</h2>
          <Suspense fallback={<PanelSkeleton />}><CompaniesSection d={d} m={m} /></Suspense>
        </div>
        <div data-hub="equipment">
          <h2 className="sec-title"><Icon name="box" size={20} />{m.economyPage.floorTitle}</h2>
          <Suspense fallback={<PanelSkeleton />}><FloorSection d={d} m={m} /></Suspense>
        </div>
      </div>
    </>
  );
}
