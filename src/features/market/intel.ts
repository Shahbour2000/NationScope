import type { History, HistoryPoint } from "@/lib/domain/market-item";
import { recipeOf } from "@/features/economy-engine/domain/recipes";

/** Every number here is a CALCULATION from API rows; the UI labels it as such. Money stays bigint in 1/10,000 gold. */

export interface WindowStats { n: number; avg: bigint | null; high: bigint | null; low: bigint | null; changePct: number | null; volume: number | null }
const EMPTY: WindowStats = { n: 0, avg: null, high: null, low: null, changePct: null, volume: null };

/** Mean price, high/low and first→last change over the trailing `hours` of a history series. */
export function windowStats(points: readonly HistoryPoint[], hours: number, now: number): WindowStats {
  const from = now - hours * 3600_000;
  const ps = points.filter((p) => { const t = Date.parse(p.at); return Number.isFinite(t) && t >= from; });
  if (ps.length === 0) return EMPTY;
  let sum = 0n; let high = ps[0]!.price; let low = ps[0]!.price; let volume = 0; let hasVol = false;
  for (const p of ps) {
    sum += p.price;
    if (p.price > high) high = p.price;
    if (p.price < low) low = p.price;
    if (p.volume !== null) { volume += p.volume; hasVol = true; }
  }
  const first = ps[0]!.price; const last = ps[ps.length - 1]!.price;
  return {
    n: ps.length, avg: sum / BigInt(ps.length), high, low,
    changePct: first > 0n ? Number(((last - first) * 10000n) / first) / 100 : null,
    volume: hasVol ? volume : null,
  };
}

export interface ItemIntel { itemCode: string; d7: WindowStats; d30: WindowStats; points: HistoryPoint[] }
export function itemIntel(code: string, history: History | null): ItemIntel {
  const points = history?.points ?? [];
  const now = Date.now();
  return { itemCode: code, d7: windowStats(points, 168, now), d30: windowStats(points, 720, now), points };
}

export interface Mover { itemCode: string; changePct: number; price: bigint; volume: number | null }
/** Biggest absolute 24-hour moves inside the supplied series. */
export function movers24(list: readonly ItemIntel[], now: number): Mover[] {
  const out: Mover[] = [];
  for (const it of list) {
    const w = windowStats(it.points, 24, now);
    if (w.n < 2 || w.changePct === null || w.avg === null) continue;
    out.push({ itemCode: it.itemCode, changePct: w.changePct, price: w.avg, volume: w.volume });
  }
  return out.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 5);
}

export interface Deposit { regionId: string; countryId: string | null; bonus: number }
export interface RegionDeposit { id: string; countryId?: string | null | undefined; deposit?: { type?: string | null; bonusPercent?: number | null } | null }
/** item code → the deposits that boost it, best bonus first. */
export function depositIndex(regions: readonly RegionDeposit[]): Map<string, Deposit[]> {
  const map = new Map<string, Deposit[]>();
  for (const r of regions) {
    const type = r.deposit?.type;
    const bonus = r.deposit?.bonusPercent;
    if (!type || bonus === null || bonus === undefined) continue;
    const list = map.get(type) ?? [];
    list.push({ regionId: r.id, countryId: r.countryId ?? null, bonus });
    map.set(type, list);
  }
  for (const list of map.values()) list.sort((a, b) => b.bonus - a.bonus);
  return map;
}

export interface Opportunity {
  itemCode: string; best: Deposit | null; regions: number; price: bigint | null;
  /** Input cost per unit in the best region after its deposit bonus; null for raw goods or when an input has no price. */
  cost: bigint | null; marginPct: number | null; kind: "raw" | "manufactured" | "unmodelled";
}

/**
 * Market price against the cost of making one unit in the best region: inputs priced at the market's
 * best ask, divided by (1 + bonus). Labour is not priced, so a positive margin is the gross spread.
 */
export function opportunity(itemCode: string, price: bigint | null, deposits: Map<string, Deposit[]>, prices: Map<string, bigint>): Opportunity {
  const list = deposits.get(itemCode) ?? [];
  const best = list[0] ?? null;
  const recipe = recipeOf(itemCode);
  if (!recipe) return { itemCode, best, regions: list.length, price, cost: null, marginPct: null, kind: "unmodelled" };
  if (recipe.kind === "raw" || Object.keys(recipe.inputs).length === 0) return { itemCode, best, regions: list.length, price, cost: null, marginPct: null, kind: "raw" };
  let cost = 0n; let known = true;
  for (const [input, qty] of Object.entries(recipe.inputs)) {
    const p = prices.get(input);
    if (p === undefined) { known = false; break; }
    cost += p * BigInt(qty);
  }
  const bonus = best?.bonus ?? 0;
  if (!known) return { itemCode, best, regions: list.length, price, cost: null, marginPct: null, kind: "manufactured" };
  const adjusted = bonus > 0 ? (cost * 100n) / BigInt(100 + Math.round(bonus)) : cost;
  const marginPct = price !== null && adjusted > 0n ? Number(((price - adjusted) * 10000n) / adjusted) / 100 : null;
  return { itemCode, best, regions: list.length, price, cost: adjusted, marginPct, kind: "manufactured" };
}
