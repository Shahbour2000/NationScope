import type { EngineContext, ItemJson, MarketRowJson } from "./data/context";
import { readCompany, storeNearFull, type CompanyState } from "./domain/company";
import { evaluatePlan, netOfTax, valuePerPP, type PlanResult, type Taxes } from "./domain/economics";
import { affordablePP, analyzeCompany, type Analysis, type MarketRowIn, type SellMode } from "./domain/engine";
import type { Evidence } from "./domain/evidence";
import { parseGoldDecimal, pctToBp, roundDiv } from "./domain/fixed";
import { dailyAbsorption, instantSale, patientSale, supplyState, tradeWindow, trendPct, volatilityPct, type Level, type SupplyState, type Trade } from "./domain/market";
import { RECIPES, recipeOf } from "./domain/recipes";
import { activityFromTrades, findOpportunities, type Opportunity } from "./domain/opportunities";
import { recommend, type Rec } from "./domain/recommendations";
import { explain, type Alternative, type Explanation, type Simulate } from "./domain/explain";
import { recommendWage } from "./domain/salary";
import { bucketSeries, type SeriesPoint } from "./domain/series";
import { SCENARIO_ORDER, type ScenarioId } from "./domain/salary";
import { levelOf, maxEnergy, productionPerShift, sustainedShiftsPerDay } from "./domain/skills";
import { upgradeRoi, type UpgradeRoi } from "./domain/upgrades";

export interface Controls {
  workers: number;
  ownPPPerDay: number;
  sellMode: SellMode;
  absorbSharePct: number;
  /** What-if: shift the output item's market prices by this percent (-50..+100). */
  priceShiftPct: number;
  caps: Record<ScenarioId, number>;
  customWage: string;
  capital: string;
  /** Wage choice the explanation and the detail panel are about. */
  scenario: ScenarioId;
}
export const DEFAULT_CAPS: Record<ScenarioId, number> = { conservative: 60, balanced: 75, competitive: 90 };

export const toRows = (rows: readonly MarketRowJson[]): Map<string, MarketRowIn> =>
  new Map(rows.map((r) => [r.itemCode, { itemCode: r.itemCode, bestAsk: r.bestAsk === null ? null : BigInt(r.bestAsk), askQty: r.askQty, bestBid: r.bestBid === null ? null : BigInt(r.bestBid), bidQty: r.bidQty, last: r.last === null ? null : BigInt(r.last) }]));

const shiftPrice = (p: bigint | null, pct: number): bigint | null => (p === null ? null : roundDiv(p * BigInt(100 + pct), 100n));

export interface MarketFacts {
  vwap7d: bigint | null; tradeCount: number; unitsPerDay: number | null; spanHours: number;
  supply: SupplyState; daysOfSupply: number | null; volatilityPct: number | null; trendPct: number | null;
  askQty: number | null; bidQty: number | null; bookLevels: number; bookEvidence: Evidence | null;
}
export interface Custom { wage: bigint; plan: PlanResult; netWagePerPP: bigint }
export interface CompanyView {
  state: CompanyState;
  analysis: Analysis;
  custom: Custom | null;
  upgrades: UpgradeRoi[];
  market: MarketFacts;
  workers: { count: number; shiftsPerDay: number; ppPerShift: number; ppPerShiftWithBonus: number; hiredPPPerDay: bigint; skillLevel: number | null; skillEvidence: Evidence; energyLevel: number | null };
  taxes: Taxes & { marketEvidence: Evidence };
  affordablePP: bigint | null;
  nearFull: boolean | null;
  /** Profit per day for a range of gross wages (what-if chart). */
  curve: { wage: bigint; profit: bigint }[];
  spark: SeriesPoint[]; sparkSource: "history" | "trades" | null;
  recs: Rec[];
  /** Why the company earns or loses what it does, one per wage choice. Every number comes from the same plan simulator. */
  explanations: Record<ScenarioId, Explanation>;
  /** Profit if wages stayed as chosen and nothing else changed, with unlimited demand (theory) is inside the explanation. */
  simulate: Simulate;
}

export function companyView(ctx: EngineContext, raw: unknown, c: Controls, nowMs: number, alts: readonly Opportunity[] = []): CompanyView | null {
  const st = readCompany(raw); if (!st) return null;
  const recipe = recipeOf(st.itemCode);
  const ppPerUnit = st.ppPerUnit ?? recipe?.ppPerUnit ?? null;
  const inputs = Object.keys(st.needs).length ? st.needs : recipe?.inputs ?? {};
  if (ppPerUnit === null) return null;
  const marketOk = ctx.market.state === "ok";
  const rows = toRows(marketOk ? (ctx.market as { value: MarketRowJson[] }).value : []);
  const o = rows.get(st.itemCode);
  if (o) rows.set(st.itemCode, { ...o, bestAsk: shiftPrice(o.bestAsk, c.priceShiftPct), bestBid: shiftPrice(o.bestBid, c.priceShiftPct), last: shiftPrice(o.last, c.priceShiftPct) });

  const itemSlot = ctx.items[st.itemCode]; const item: ItemJson | null = itemSlot?.state === "ok" ? itemSlot.value : null;
  const bids: Level[] | null = item && item.bids.length ? item.bids.map(([p, q]) => ({ price: shiftPrice(BigInt(p), c.priceShiftPct)!, qty: q })) : null;
  const trades: Trade[] = item ? item.trades.map(([p, q, at]) => ({ price: BigInt(p), qty: q, at })) : [];
  const win = tradeWindow(trades, nowMs, 7 * 86_400_000), abs = dailyAbsorption(trades, nowMs);
  const sup = supplyState(rows.get(st.itemCode)?.askQty ?? null, abs.unitsPerDay);

  const taxSlot = ctx.taxes?.state === "ok" ? ctx.taxes : null;
  const marketPct = taxSlot?.value.marketPct ?? null;
  const taxes: Taxes = { marketBp: marketPct === null ? 0n : pctToBp(marketPct), productionBp: st.productionTaxBp ?? 0n, incomeBp: st.incomeBp ?? 0n };

  const playerSlot = ctx.player?.state === "ok" ? ctx.player : null;
  const skillLevel = playerSlot ? levelOf(playerSlot.value.skills, "production") : null;
  const energyLevel = playerSlot ? levelOf(playerSlot.value.skills, "energy") : null;
  const base = productionPerShift(skillLevel ?? 0);
  const skillEvidence: Evidence = skillLevel === null ? "assumption" : "inferred";
  const ppShift = base.value, ppShiftBonus = Math.round((ppShift * (100 + st.bonusTotalPct)) / 100);
  const shifts = sustainedShiftsPerDay(maxEnergy(energyLevel ?? 0).value);
  const workers = Math.max(0, Math.floor(c.workers));
  const hired = BigInt(workers * shifts * ppShiftBonus);

  const jobs = ctx.jobs.state === "ok" ? ctx.jobs : null;
  const allowed = jobs?.value.allowed ? { min: BigInt(jobs.value.allowed.min), max: BigInt(jobs.value.allowed.max), median: BigInt(jobs.value.allowed.median) } : null;
  const weak = (e: Evidence | undefined): Evidence => e ?? "assumption";
  const analysis = analyzeCompany({
    item: st.itemCode, ppPerUnit, inputs, rows, bids, vwap7d: win.vwap, unitsPerDay: abs.unitsPerDay, absorbSharePct: c.absorbSharePct, taxes,
    offersNet: jobs ? jobs.value.offersNet.map((x) => BigInt(x)) : [], allowed, hiredPPPerDay: hired, ownPPPerDay: BigInt(Math.max(0, Math.floor(c.ownPPPerDay))),
    sellMode: c.sellMode, capPctOverride: c.caps, workerPPPerShift: ppShift, workerShiftsPerDay: shifts, bonusPct: st.bonusTotalPct,
    evidence: {
      prices: c.priceShiftPct !== 0 ? "user" : weak(ctx.market.state === "ok" ? ctx.market.evidence : undefined), wages: weak(jobs?.evidence),
      skill: skillEvidence === "assumption" ? "assumption" : "inferred", taxes: marketPct === null ? "assumption" : weak(taxSlot?.evidence),
      recipe: st.ppPerUnit !== null ? "live" : recipe?.mapping ?? "assumption",
    },
  });

  const ownPP = BigInt(Math.max(0, Math.floor(c.ownPPPerDay)));
  const outRow = rows.get(st.itemCode);
  const bidLevels: Level[] = bids ?? (outRow?.bestBid != null && (outRow.bidQty ?? 0) > 0 ? [{ price: outRow.bestBid, qty: outRow.bidQty ?? 0 }] : []);
  const capUnits = abs.unitsPerDay === null ? null : (abs.unitsPerDay * c.absorbSharePct) / 100;
  const askRef = outRow?.bestAsk ?? outRow?.last ?? null;
  const scaleP = (p: bigint, pct: number): bigint => roundDiv(p * BigInt(100 + pct), 100n);
  /** The ONE plan simulator: scenarios, custom wage, curve, explanations and action impacts all run through it. */
  const simFor = (defaultWage: bigint): Simulate => (o = {}) => {
    const x = o.extraPricePct ?? 0;
    const lv = bidLevels.map((l) => ({ price: scaleP(l.price, x), qty: l.qty }));
    const ref = analysis.referencePrice === null ? null : scaleP(analysis.referencePrice, x);
    const sell = o.unlimitedDemand ? patientSale(ref, null) : c.sellMode === "instant" ? instantSale(lv) : patientSale(askRef === null ? null : scaleP(askRef, x), capUnits);
    const tx: Taxes = o.noTaxes ? { ...taxes, marketBp: 0n, productionBp: 0n } : taxes;
    return evaluatePlan({ ppHired: o.hiredPP ?? hired, ppOwn: o.ownPP ?? ownPP, wage: o.wage ?? defaultWage, ppPerUnit, ingredientCostPerUnit: analysis.ingredientPerUnit ?? 0n, taxes: tx, sell });
  };
  let custom: Custom | null = null;
  const cw = c.customWage.trim() === "" ? null : parseGoldDecimal(c.customWage);
  if (cw !== null && analysis.ok) custom = { wage: cw, netWagePerPP: netOfTax(cw, taxes.incomeBp), plan: simFor(cw)() };

  const steel = rows.get("steel")?.bestAsk ?? null;
  const near = storeNearFull(st, nowMs);
  const upgrades = st.upgrades.flatMap((u) => { const r = upgradeRoi(u, { steelAsk: steel, resourceAsk: u.next ? rows.get(u.next.constructionResource)?.bestAsk ?? null : null }, analysis.vpp, near); return r ? [r] : []; });
  const capital = parseGoldDecimal(c.capital);
  const bal = analysis.outcomes.find((x) => x.rec.id === "balanced");
  const aff = capital !== null && bal && analysis.ingredientPerUnit !== null ? affordablePP(capital, bal.rec.wage, ppPerUnit, analysis.ingredientPerUnit) : null;

  // Profit-vs-wage curve (25 steps up to the legal maximum or twice the break-even wage).
  const curve: CompanyView["curve"] = [];
  if (analysis.ok && analysis.vpp !== null) {
    const top = allowed ? allowed.max : analysis.vpp > 0n ? analysis.vpp * 2n : 1000n;
    for (let k = 0; k <= 24; k++) { const w = (top * BigInt(k)) / 24n; curve.push({ wage: w, profit: simFor(w)().profit }); }
  }
  // Price picture: the 7-day history when its (unverified) shape parsed, otherwise the latest trades of this item.
  const shiftN = (p: string) => Number(shiftPrice(BigInt(p), c.priceShiftPct) ?? 0n);
  const histPts = item?.history && item.history.points.length >= 2 ? bucketSeries(item.history.points.map(([at, p]) => ({ at, price: shiftN(p) }))) : [];
  const tradePts = bucketSeries(trades.map((t) => ({ at: t.at, price: Number(t.price) })));
  const spark = histPts.length >= 2 ? histPts : tradePts.length >= 2 ? tradePts : [];
  const sparkSource: CompanyView["sparkSource"] = histPts.length >= 2 ? "history" : tradePts.length >= 2 ? "trades" : null;
  const neededPP = hired + ownPP;
  const recs = recommend({ analysis, upgrades, affordablePP: aff, neededPP });
  // Alternatives: same workers and own points on another product, balanced wage for THAT product, visible best bid only.
  const jobNets = jobs ? jobs.value.offersNet.map((x) => BigInt(x)) : [];
  const alternatives: Alternative[] = [];
  for (const o of alts) {
    if (alternatives.length >= 3) break;
    if (o.item === st.itemCode || o.vppInstant === null || o.ingredientCost === null || o.signals.includes("no-bids") || o.signals.includes("thin-depth")) continue;
    const m = rows.get(o.item); if (!m || m.bestBid === null) continue;
    const rec = recommendWage("balanced", { offersNet: jobNets, incomeBp: taxes.incomeBp, breakEven: o.vppInstant, allowed, capPctOverride: c.caps });
    const plan = evaluatePlan({ ppHired: hired, ppOwn: ownPP, wage: rec.wage, ppPerUnit: o.recipe.ppPerUnit, ingredientCostPerUnit: o.ingredientCost, taxes, sell: instantSale([{ price: m.bestBid, qty: m.bidQty ?? 0 }]) });
    alternatives.push({ item: o.item, profitAfter: plan.profit, wage: rec.wage, vppInstant: o.vppInstant });
  }
  const explanations = {} as Record<ScenarioId, Explanation>;
  for (const id of SCENARIO_ORDER) {
    const oc = analysis.outcomes.find((x) => x.rec.id === id);
    explanations[id] = oc
      ? explain({ plan: oc.plan, wage: oc.rec.wage, vpp: analysis.vpp, allowed, hiredPP: hired, ownPP, affordablePP: aff, neededPP, referencePrice: analysis.referencePrice, sim: simFor(oc.rec.wage), alternatives })
      : explain({ plan: evaluatePlan({ ppHired: 0n, ppOwn: 0n, wage: 0n, ppPerUnit, ingredientCostPerUnit: 0n, taxes, sell: instantSale([]) }), wage: 0n, vpp: null, allowed, hiredPP: 0n, ownPP: 0n, affordablePP: null, neededPP: 0n, referencePrice: null, sim: simFor(0n), alternatives: [] });
  }

  return {
    state: st, analysis, custom, upgrades, nearFull: near, affordablePP: aff, curve, spark, sparkSource, recs, explanations, simulate: simFor(0n),
    market: { vwap7d: win.vwap, tradeCount: win.count, unitsPerDay: abs.unitsPerDay, spanHours: abs.spanHours, supply: sup.state, daysOfSupply: sup.daysOfSupply, volatilityPct: volatilityPct(trades), trendPct: trendPct(trades), askQty: rows.get(st.itemCode)?.askQty ?? null, bidQty: rows.get(st.itemCode)?.bidQty ?? null, bookLevels: item?.bookDepthLevels ?? 0, bookEvidence: itemSlot?.state === "ok" ? itemSlot.evidence : null },
    workers: { count: workers, shiftsPerDay: shifts, ppPerShift: ppShift, ppPerShiftWithBonus: ppShiftBonus, hiredPPPerDay: hired, skillLevel, skillEvidence, energyLevel },
    taxes: { ...taxes, marketEvidence: marketPct === null ? "assumption" : weak(taxSlot?.evidence) },
  };
}
export { valuePerPP };

export interface OverviewInput { capacityPP: bigint | null; capital: bigint | null }
export interface Overview { opps: Opportunity[]; referenceWage: bigint | null; marketPct: number | null; productionPct: number | null; activitySpanHours: number | null }
/** Cross-product opportunities from the market snapshot. Production tax is the player's location country rate (an approximation: the real rate is the company's region). */
export function overview(ctx: EngineContext, o: OverviewInput, nowMs: number): Overview {
  const tax = ctx.taxes?.state === "ok" ? ctx.taxes.value : null;
  const marketPct = tax?.marketPct ?? null, productionPct = tax?.productionPct ?? null;
  const rows = toRows(ctx.market.state === "ok" ? ctx.market.value : []);
  const act = ctx.activity.state === "ok" ? activityFromTrades(ctx.activity.value.map(([itemCode, qty, at]) => ({ itemCode, qty, at })), nowMs) : null;
  const jobs = ctx.jobs.state === "ok" ? ctx.jobs.value : null;
  const opps = rows.size === 0 ? [] : findOpportunities({
    rows, taxes: { marketBp: marketPct === null ? 0n : pctToBp(marketPct), productionBp: productionPct === null ? 0n : pctToBp(productionPct) }, recipes: RECIPES,
    referenceWage: jobs?.allowed ? BigInt(jobs.allowed.median) : null, activity: act, capacityPP: o.capacityPP, capital: o.capital,
  });
  return { opps, referenceWage: jobs?.allowed ? BigInt(jobs.allowed.median) : null, marketPct, productionPct, activitySpanHours: act ? act.spanHours : null };
}

/** PP per day the player could supply with `workers` workers at their own skill levels (no company bonus). Null without a player. */
export function capacityFromPlayer(ctx: EngineContext, workers: number): { pp: bigint; ppShift: number; shifts: number; skillKnown: boolean } | null {
  if (ctx.player?.state !== "ok") return null;
  const sk = ctx.player.value.skills;
  const lvl = levelOf(sk, "production"), en = levelOf(sk, "energy");
  const ppShift = productionPerShift(lvl ?? 0).value, shifts = sustainedShiftsPerDay(maxEnergy(en ?? 0).value);
  return { pp: BigInt(Math.max(0, Math.floor(workers)) * ppShift * shifts), ppShift, shifts, skillKnown: lvl !== null };
}
