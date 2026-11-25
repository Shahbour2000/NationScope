import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { loadEngineContext } from "@/features/economy-engine/data/context";
import { EngineView } from "@/features/economy-engine/ui/EngineView";
import { textFor } from "@/features/economy-engine/ui/text";
import { itemName } from "@/features/entities/display";
import { getDisplay } from "@/features/entities/display.server";
import { RECIPES } from "@/features/economy-engine/domain/recipes";
import { getLocale } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Economy Engine" };

export default async function EngineEconomyPage({ searchParams }: { searchParams: Promise<{ pid?: string | string[]; player?: string | string[] }> }) {
  const locale = await getLocale();
  const t = textFor(locale);
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  // `pid` is the explicit selection from the autocomplete. `player` (an exact name) is kept only so old links still work.
  const pid = one(sp.pid).slice(0, 80), player = one(sp.player).slice(0, 40).trim();
  const ctx = await loadEngineContext(/^[A-Za-z0-9_-]{1,80}$/.test(pid) ? { playerId: pid } : player ? { player } : {});
  const d = await getDisplay();
  const codes = new Set<string>(RECIPES.map((r) => r.item));
  if (ctx.companies?.state === "ok") for (const c of ctx.companies.value) { const code = (c as { itemCode?: unknown }).itemCode; if (typeof code === "string") codes.add(code); }
  const names = Object.fromEntries([...codes].map((c) => [c, itemName(c, d)]));
  return (
    <>
      <PageHero icon="chart" kicker={t.kicker} title={t.title} sub={t.sub} />
      <EngineView key={ctx.player?.state === "ok" ? ctx.player.value.id : "none"} ctx={ctx} nowMs={Date.now()} locale={locale} names={names} />
    </>
  );
}
