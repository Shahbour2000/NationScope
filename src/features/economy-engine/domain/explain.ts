import type { PlanResult } from "./economics";
import type { AllowedWage } from "./salary";

/**
 * Explains a loss using only numbers the plan simulator produced. Every "action" carries the profit the simulator
 * computed AFTER that action, so a recommendation can never promise more than the simulation confirms.
 */
export interface SimOptions {
  /** Extra price change on top of the current what-if, in percent (relative). */
  extraPricePct?: number;
  wage?: bigint;
  hiredPP?: bigint;
  ownPP?: bigint;
  /** Ignore market and production tax. */
  noTaxes?: boolean;
  /** Pretend every produced unit sells at the reference price (theoretical profit). */
  unlimitedDemand?: boolean;
}
export type Simulate = (o?: SimOptions) => PlanResult;

export interface Alternative { item: string; profitAfter: bigint; wage: bigint; vppInstant: bigint }

export type Cause =
  | { code: "ingredients"; weight: bigint; revenue: bigint; ingredients: bigint }
  | { code: "labour"; weight: bigint; marginBeforeLabour: bigint; labour: bigint }
  | { code: "taxes"; weight: bigint; taxes: bigint; profitWithoutTaxes: bigint }
  | { code: "unsold"; weight: bigint; unsoldUnits: number; producedUnits: number; sharePct: number; lostRevenue: bigint }
  | { code: "capital"; weight: bigint; affordablePP: bigint; neededPP: bigint };

export type Action =
  | { kind: "wage"; wage: bigint; profitAfter: bigint; delta: bigint }
  | { kind: "own-work"; profitAfter: bigint; delta: bigint }
  | { kind: "pause"; profitAfter: bigint; delta: bigint }
  | { kind: "switch"; item: string; wage: bigint; profitAfter: bigint; delta: bigint };

export type Limit =
  | { code: "legal-minimum"; minimum: bigint; valuePerPoint: bigint }
  | { code: "negative-value"; valuePerPoint: bigint };

/** What would have to change, each confirmed by re-running the simulator. */
export interface Needs {
  /** Smallest price rise (percent, whole numbers up to 300) at which the company breaks even at the current wage; null = none up to +300%. */
  priceRisePct: number | null;
  /** Highest wage at which it breaks even (the value per point), if positive. */
  maxWage: bigint | null;
}

export interface Explanation {
  status: "profit" | "loss" | "idle";
  profit: bigint;
  /** Where the money goes (all bigint, same plan as the headline profit). */
  parts: { grossSales: bigint; marketTax: bigint; netSales: bigint; ingredients: bigint; labour: bigint };
  causes: Cause[];
  needs: Needs;
  actions: Action[];
  limits: Limit[];
  /** "fixable": some action reaches a profit. "stop-only": only stopping the loss is possible. "none": nothing helps. */
  verdict: "fixable" | "stop-only" | "none" | "n/a";
  theoreticalProfit: bigint;
  /** Profit lost because production cannot be sold to the buyers that are visible. */
  unsoldCost: bigint;
}

/** NationScope rule of thumb: an unsold share below this is not reported as a cause. */
export const UNSOLD_SHARE_MIN_PCT = 10;
export const PRICE_RISE_MAX_PCT = 300;
/** A wage action targets this share of the break-even wage (same as the approved "balanced" cap). */
export const WAGE_TARGET_PCT = 75n;

export interface ExplainInput {
  plan: PlanResult;
  wage: bigint;
  /** Break-even gross wage per PP (value per point) under the sale model of the plan. */
  vpp: bigint | null;
  allowed: AllowedWage | null;
  hiredPP: bigint;
  ownPP: bigint;
  affordablePP: bigint | null;
  neededPP: bigint;
  referencePrice: bigint | null;
  sim: Simulate;
  alternatives: readonly Alternative[];
}

export function explain(i: ExplainInput): Explanation {
  const p = i.plan;
  const parts = { grossSales: p.grossRevenue, marketTax: p.marketTax, netSales: p.netRevenue, ingredients: p.ingredientCost, labour: p.labourCost };
  const empty: Explanation = { status: p.ppTotal === 0n ? "idle" : p.profit >= 0n ? "profit" : "loss", profit: p.profit, parts, causes: [], needs: { priceRisePct: null, maxWage: null }, actions: [], limits: [], verdict: "n/a", theoreticalProfit: p.profit, unsoldCost: 0n };
  if (p.ppTotal === 0n) return empty;

  const theoretical = i.sim({ unlimitedDemand: true });
  const unsoldCost = theoretical.profit > p.profit ? theoretical.profit - p.profit : 0n;
  if (p.profit >= 0n) return { ...empty, theoreticalProfit: theoretical.profit, unsoldCost };

  // ---- causes (only those that actually apply) ----
  const causes: Cause[] = [];
  const marginBeforeLabour = p.netRevenue - p.ingredientCost;
  if (marginBeforeLabour < 0n) causes.push({ code: "ingredients", weight: p.ingredientCost, revenue: p.netRevenue, ingredients: p.ingredientCost });
  // Weights are comparable: each is the profit gained if that one factor alone disappeared (inputs: when they exceed sales; wages: their full cost; taxes; unsold units).
  if (p.labourCost > 0n) causes.push({ code: "labour", weight: p.labourCost, marginBeforeLabour, labour: p.labourCost });
  const noTax = i.sim({ noTaxes: true });
  if (noTax.profit >= 0n) causes.push({ code: "taxes", weight: noTax.profit - p.profit, taxes: noTax.profit - p.profit, profitWithoutTaxes: noTax.profit });
  const share = p.unitsAfterProductionTax > 0 ? (p.unitsUnsold * 100) / p.unitsAfterProductionTax : 0;
  if (p.unitsUnsold > 0 && share >= UNSOLD_SHARE_MIN_PCT) causes.push({ code: "unsold", weight: unsoldCost, unsoldUnits: p.unitsUnsold, producedUnits: p.unitsAfterProductionTax, sharePct: share, lostRevenue: unsoldCost });
  if (i.affordablePP !== null && i.affordablePP < i.neededPP) causes.push({ code: "capital", weight: 0n, affordablePP: i.affordablePP, neededPP: i.neededPP });
  causes.sort((a, b) => (a.weight === b.weight ? 0 : a.weight > b.weight ? -1 : 1));

  // ---- limits (why some obvious fixes are impossible) ----
  const limits: Limit[] = [];
  if (i.vpp !== null && i.vpp <= 0n) limits.push({ code: "negative-value", valuePerPoint: i.vpp });
  else if (i.vpp !== null && i.allowed && i.allowed.min > i.vpp) limits.push({ code: "legal-minimum", minimum: i.allowed.min, valuePerPoint: i.vpp });

  // ---- needs: confirmed by simulation ----
  let priceRisePct: number | null = null;
  if (i.sim({ extraPricePct: PRICE_RISE_MAX_PCT }).profit >= 0n) {
    let lo = 0, hi = PRICE_RISE_MAX_PCT;
    while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (i.sim({ extraPricePct: mid }).profit >= 0n) hi = mid; else lo = mid + 1; }
    priceRisePct = lo;
  }
  const needs: Needs = { priceRisePct, maxWage: i.vpp !== null && i.vpp > 0n ? i.vpp : null };

  // ---- actions: every number comes from the simulator ----
  const actions: Action[] = [];
  const add = (a: Action) => { if (a.profitAfter > p.profit) actions.push(a); };
  if (i.hiredPP > 0n && i.vpp !== null && i.vpp > 0n && !limits.some((l) => l.code === "legal-minimum")) {
    let w = (i.vpp * WAGE_TARGET_PCT) / 100n;
    if (i.allowed && w < i.allowed.min) w = i.allowed.min;
    if (w < i.wage) { const r = i.sim({ wage: w }); add({ kind: "wage", wage: w, profitAfter: r.profit, delta: r.profit - p.profit }); }
  }
  if (i.hiredPP > 0n) {
    const r = i.sim({ hiredPP: 0n });
    add(i.ownPP > 0n ? { kind: "own-work", profitAfter: r.profit, delta: r.profit - p.profit } : { kind: "pause", profitAfter: r.profit, delta: r.profit - p.profit });
  } else if (i.ownPP > 0n) {
    const r = i.sim({ ownPP: 0n });
    add({ kind: "pause", profitAfter: r.profit, delta: r.profit - p.profit });
  }
  // Only the single best alternative is offered: several near-identical "switch" lines would crowd out the simpler fixes.
  const bestAlt = [...i.alternatives].sort((a, b) => (a.profitAfter === b.profitAfter ? 0 : a.profitAfter > b.profitAfter ? -1 : 1))[0];
  if (bestAlt) add({ kind: "switch", item: bestAlt.item, wage: bestAlt.wage, profitAfter: bestAlt.profitAfter, delta: bestAlt.profitAfter - p.profit });
  actions.sort((a, b) => (a.profitAfter === b.profitAfter ? 0 : a.profitAfter > b.profitAfter ? -1 : 1));
  const best = actions[0];
  const verdict: Explanation["verdict"] = !best ? "none" : actions.some((a) => a.profitAfter > 0n) ? "fixable" : "stop-only";
  return { status: "loss", profit: p.profit, parts, causes, needs, actions, limits, verdict, theoreticalProfit: theoretical.profit, unsoldCost };
}

/** The headline sentence of an explanation: the largest applicable cause. */
export const mainCause = (e: Explanation): Cause | null => e.causes.find((c) => c.code !== "capital") ?? e.causes[0] ?? null;
