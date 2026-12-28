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
export function movers24(list: readonly ItemIntel[], now: number, minVolume = 1000, take = 3): Mover[] {
  const all: Mover[] = [];
  for (const it of list) {
    const w = windowStats(it.points, 24, now);
    if (w.n < 2 || w.changePct === null || w.avg === null) continue;
    all.push({ itemCode: it.itemCode, changePct: w.changePct, price: w.avg, volume: w.volume });
  }
  // A thin market moves on one trade, so the board only ranks goods that actually traded.
  const liquid = all.filter((m) => (m.volume ?? 0) >= minVolume);
  const pool = liquid.length > 0 ? liquid : all;
  return pool.sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, take);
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
 * Market price against the cost of making one unit in the best region. A region's deposit boosts ONE
 * resource, so each candidate region discounts only the input it holds and the rest are paid at the
 * market's best ask. Labour is not priced, so a positive margin is the gross spread before wages.
 */
export function opportunity(itemCode: string, price: bigint | null, deposits: Map<string, Deposit[]>, prices: Map<string, bigint>): Opportunity {
  const recipe = recipeOf(itemCode);
  const own = deposits.get(itemCode) ?? [];
  if (!recipe) return { itemCode, best: own[0] ?? null, regions: own.length, price, cost: null, marginPct: null, kind: "unmodelled" };
  const inputs = Object.entries(recipe.inputs);
  if (recipe.kind === "raw" || inputs.length === 0) return { itemCode, best: own[0] ?? null, regions: own.length, price, cost: null, marginPct: null, kind: "raw" };

  let full = 0n; let known = true;
  for (const [input, qty] of inputs) {
    const p = prices.get(input);
    if (p === undefined) { known = false; break; }
    full += p * BigInt(qty);
  }
  if (!known) return { itemCode, best: null, regions: 0, price, cost: null, marginPct: null, kind: "manufactured" };

  let bestCost: bigint | null = null;
  let best: Deposit | null = null;
  let bestRegions = 0;
  for (const [input, qty] of inputs) {
    const p = prices.get(input);
    if (p === undefined) continue;
    const list = deposits.get(input) ?? [];
    const gross = p * BigInt(qty);
    for (const d of list) {
      const saved = d.bonus > 0 ? gross - (gross * 100n) / BigInt(100 + Math.round(d.bonus)) : 0n;
      const cost = full - saved;
      if (bestCost === null || cost < bestCost) { bestCost = cost; best = d; bestRegions = list.length; }
    }
  }
  const cost = bestCost ?? full;
  const marginPct = price !== null && cost > 0n ? Number(((price - cost) * 10000n) / cost) / 100 : null;
  return { itemCode, best, regions: best ? bestRegions : 0, price, cost, marginPct, kind: "manufactured" };
}
