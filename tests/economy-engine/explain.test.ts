import { describe, expect, it } from "vitest";
import { evaluatePlan, valuePerPP, type Taxes } from "@/features/economy-engine/domain/economics";
import { explain, mainCause, UNSOLD_SHARE_MIN_PCT, type ExplainInput, type SimOptions } from "@/features/economy-engine/domain/explain";
import { instantSale, patientSale } from "@/features/economy-engine/domain/market";

interface World { price: bigint; bidQty: number; ppu: number; ingr: bigint; taxes: Taxes; wage: bigint; hired: bigint; own: bigint; allowed?: { min: bigint; max: bigint; median: bigint } | null }
const W = (o: Partial<World> = {}): World => ({ price: 2000n, bidQty: 1_000_000, ppu: 1, ingr: 0n, taxes: { marketBp: 0n, productionBp: 0n, incomeBp: 0n }, wage: 1000n, hired: 100n, own: 0n, allowed: null, ...o });
const sim = (w: World) => (o: SimOptions = {}) => {
  const f = BigInt(100 + (o.extraPricePct ?? 0));
  const price = (w.price * f) / 100n;
  const taxes: Taxes = o.noTaxes ? { ...w.taxes, marketBp: 0n, productionBp: 0n } : w.taxes;
  const sell = o.unlimitedDemand ? patientSale(price, null) : instantSale([{ price, qty: w.bidQty }]);
  return evaluatePlan({ ppHired: o.hiredPP ?? w.hired, ppOwn: o.ownPP ?? w.own, wage: o.wage ?? w.wage, ppPerUnit: w.ppu, ingredientCostPerUnit: w.ingr, taxes, sell });
};
const input = (w: World, over: Partial<ExplainInput> = {}): ExplainInput => {
  const s = sim(w); const plan = s();
  const vpp = valuePerPP({ unitPrice: w.price, ppPerUnit: w.ppu, ingredientCostPerUnit: w.ingr, taxes: w.taxes }).perPP;
  return { plan, wage: w.wage, vpp, allowed: w.allowed ?? null, hiredPP: w.hired, ownPP: w.own, affordablePP: null, neededPP: w.hired + w.own, referencePrice: w.price, sim: s, alternatives: [], ...over };
};

describe("profitable and idle companies", () => {
  it("a profit gets no causes and no actions", () => { const e = explain(input(W({ wage: 500n }))); expect(e.status).toBe("profit"); expect(e.causes).toEqual([]); expect(e.actions).toEqual([]); expect(e.verdict).toBe("n/a"); });
  it("no production is idle", () => { expect(explain(input(W({ hired: 0n, own: 0n }))).status).toBe("idle"); });
});

describe("wage-driven loss", () => {
  const w = W({ wage: 3000n }); const e = explain(input(w));
  it("is a loss caused by labour, profitable before wages", () => {
    expect(e.status).toBe("loss"); const c = mainCause(e)!; expect(c.code).toBe("labour");
    if (c.code === "labour") { expect(c.marginBeforeLabour).toBe(200_000n); expect(c.labour).toBe(300_000n); expect(c.weight).toBe(300_000n); }
    expect(e.profit).toBe(-100_000n);
  });
  it("lowering the wage is offered with the simulator's own profit", () => {
    const a = e.actions.find((x) => x.kind === "wage")!; expect(a).toBeDefined();
    if (a.kind === "wage") { expect(a.wage).toBe(1500n); expect(a.profitAfter).toBe(sim(w)({ wage: 1500n }).profit); expect(a.delta).toBe(a.profitAfter - e.profit); expect(a.profitAfter).toBe(50_000n); }
    expect(e.verdict).toBe("fixable");
  });
  it("says what would have to change: max wage and a price rise confirmed by simulation", () => {
    expect(e.needs.maxWage).toBe(2000n);
    const r = e.needs.priceRisePct!; expect(r).toBe(50); expect(sim(w)({ extraPricePct: r }).profit >= 0n).toBe(true); expect(sim(w)({ extraPricePct: r - 1 }).profit < 0n).toBe(true);
  });
});

describe("ingredient-driven loss", () => {
  const w = W({ price: 1000n, ingr: 1500n, wage: 100n }); const e = explain(input(w));
  it("names ingredients as the main cause with the real amounts", () => {
    const c = mainCause(e)!; expect(c.code).toBe("ingredients"); if (c.code === "ingredients") { expect(c.revenue).toBe(100_000n); expect(c.ingredients).toBe(150_000n); expect(c.weight).toBe(150_000n); }
  });
  it("reports that value per point is negative and no wage can fix it", () => {
    expect(e.limits).toEqual([{ code: "negative-value", valuePerPoint: -500n }]); expect(e.needs.maxWage).toBeNull(); expect(e.actions.some((a) => a.kind === "wage")).toBe(false);
  });
  it("only stopping the loss is possible, and it is not promised as a profit", () => {
    expect(e.verdict).toBe("stop-only"); expect(e.actions[0]).toMatchObject({ kind: "pause", profitAfter: 0n });
  });
  it("a price rise that fixes it is confirmed, or absent", () => { expect(e.needs.priceRisePct).toBe(60); /* (1,500 inputs + 100 wage) / 1,000 price = +60% */ expect(sim(w)({ extraPricePct: e.needs.priceRisePct! }).profit >= 0n).toBe(true); });
});

describe("tax-driven loss", () => {
  const w = W({ price: 1000n, wage: 950n, taxes: { marketBp: 1000n, productionBp: 0n, incomeBp: 0n } }); const e = explain(input(w));
  it("is flagged only because removing taxes would make it profitable", () => {
    const t = e.causes.find((c) => c.code === "taxes")!; expect(t).toBeDefined();
    if (t.code === "taxes") { expect(t.profitWithoutTaxes).toBe(5000n); expect(t.taxes).toBe(10_000n); }
  });
  it("is not flagged when taxes are not decisive", () => {
    const w2 = W({ price: 1000n, wage: 2000n, taxes: { marketBp: 1000n, productionBp: 0n, incomeBp: 0n } });
    expect(explain(input(w2)).causes.some((c) => c.code === "taxes")).toBe(false);
  });
  it("production tax counts too", () => {
    const w3 = W({ price: 1000n, wage: 980n, taxes: { marketBp: 0n, productionBp: 500n, incomeBp: 0n } });
    expect(explain(input(w3)).causes.some((c) => c.code === "taxes")).toBe(true);
  });
});

describe("demand-driven loss (unsold production)", () => {
  const w = W({ price: 3000n, ingr: 500n, wage: 500n, bidQty: 20 }); const e = explain(input(w));
  it("reports the unsold share with real unit counts and the cost of not selling", () => {
    const c = e.causes.find((x) => x.code === "unsold")!; expect(c).toBeDefined();
    if (c.code === "unsold") { expect(c.unsoldUnits).toBe(80); expect(c.producedUnits).toBe(100); expect(c.sharePct).toBe(80); expect(c.lostRevenue).toBe(e.unsoldCost); }
    expect(e.theoreticalProfit > e.profit).toBe(true); expect(e.theoreticalProfit).toBe(sim(w)({ unlimitedDemand: true }).profit); expect(e.profit).toBe(sim(w)().profit);
  });
  it("a small unsold share is not reported", () => {
    const w2 = W({ price: 3000n, ingr: 500n, wage: 2600n, bidQty: 95 }); const e2 = explain(input(w2));
    expect(e2.status).toBe("loss"); expect(e2.causes.some((c) => c.code === "unsold")).toBe(false); expect(UNSOLD_SHARE_MIN_PCT).toBe(10);
  });
});

describe("limits, capital, own work, alternatives", () => {
  it("a legal minimum above the value per point blocks the wage fix and says why", () => {
    const e = explain(input(W({ wage: 400n, allowed: { min: 300n, max: 3000n, median: 800n }, price: 250n })));
    expect(e.limits).toEqual([{ code: "legal-minimum", minimum: 300n, valuePerPoint: 250n }]); expect(e.actions.some((a) => a.kind === "wage")).toBe(false);
  });
  it("own work is offered when the player has own points, and costs no wage", () => {
    const w = W({ wage: 4000n, own: 50n }); const e = explain(input(w)); const a = e.actions.find((x) => x.kind === "own-work")!;
    expect(e.profit).toBe(-100_000n); expect(a.profitAfter).toBe(sim(w)({ hiredPP: 0n }).profit); expect(a.profitAfter).toBe(100_000n);
  });
  it("capital shortage is reported without a weight in the ranking", () => {
    const e = explain(input(W({ wage: 3000n }), { affordablePP: 10n, neededPP: 100n }));
    const c = e.causes.find((x) => x.code === "capital")!; expect(c).toMatchObject({ affordablePP: 10n, neededPP: 100n }); expect(mainCause(e)!.code).not.toBe("capital");
  });
  it("only the single best alternative is offered", () => {
    const e = explain(input(W({ wage: 3000n }), { alternatives: [{ item: "a", profitAfter: 5n, wage: 1n, vppInstant: 1n }, { item: "b", profitAfter: 9n, wage: 1n, vppInstant: 1n }, { item: "c", profitAfter: 7n, wage: 1n, vppInstant: 1n }] }));
    expect(e.actions.filter((a) => a.kind === "switch").map((a) => (a.kind === "switch" ? a.item : ""))).toEqual(["b"]);
  });
  it("only alternatives that beat the current result become actions", () => {
    const e = explain(input(W({ wage: 3000n }), { alternatives: [{ item: "steel", profitAfter: 5n, wage: 1n, vppInstant: 1n }, { item: "iron", profitAfter: -10_000_000n, wage: 1n, vppInstant: 1n }] }));
    expect(e.actions.some((a) => a.kind === "switch" && a.item === "steel")).toBe(true); expect(e.actions.some((a) => a.kind === "switch" && a.item === "iron")).toBe(false);
  });
  it("several causes at once are all listed, largest first; 'none' when nothing helps", () => {
    const w = W({ price: 1000n, ingr: 1500n, wage: 900n, bidQty: 20, hired: 100n, own: 0n }); const e = explain(input(w));
    expect(e.causes.map((c) => c.code)).toEqual(expect.arrayContaining(["ingredients", "labour"])); for (let i = 1; i < e.causes.length; i++) expect(e.causes[i - 1]!.weight >= e.causes[i]!.weight).toBe(true);
    const e0 = explain(input(w, { hiredPP: 0n, ownPP: 100n, sim: (o) => sim(w)({ ...o, hiredPP: 0n, ownPP: 100n }), plan: sim(w)({ hiredPP: 0n, ownPP: 100n }) }));
    expect(["stop-only", "none"]).toContain(e0.verdict);
  });
});

describe("consistency between explanation and simulator (property)", () => {
  it("every action equals the simulator, deltas add up, actions are sorted, a 'fixable' verdict has a real profit", () => {
    let seed = 99; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    for (let k = 0; k < 300; k++) {
      const w = W({ price: BigInt(Math.floor(r() * 4000) + 100), ingr: BigInt(Math.floor(r() * 2500)), wage: BigInt(Math.floor(r() * 3000) + 50), ppu: [1, 2, 8][Math.floor(r() * 3)]!, bidQty: Math.floor(r() * 400) + 1,
        hired: BigInt(Math.floor(r() * 500) + 1), own: BigInt(Math.floor(r() * 100)), taxes: { marketBp: BigInt(Math.floor(r() * 3000)), productionBp: BigInt(Math.floor(r() * 1500)), incomeBp: 0n } });
      const e = explain(input(w)); const s = sim(w);
      if (e.status !== "loss") continue;
      for (const a of e.actions) {
        expect(a.delta).toBe(a.profitAfter - e.profit); expect(a.profitAfter > e.profit).toBe(true);
        if (a.kind === "wage") expect(a.profitAfter).toBe(s({ wage: a.wage }).profit);
        if (a.kind === "own-work") expect(a.profitAfter).toBe(s({ hiredPP: 0n }).profit);
        if (a.kind === "pause") expect(a.profitAfter).toBe(w.hired > 0n ? s({ hiredPP: 0n }).profit : s({ ownPP: 0n }).profit);
      }
      for (let i = 1; i < e.actions.length; i++) expect(e.actions[i - 1]!.profitAfter >= e.actions[i]!.profitAfter).toBe(true);
      if (e.verdict === "fixable") expect(e.actions.some((a) => a.profitAfter > 0n)).toBe(true);
      if (e.verdict === "stop-only") expect(e.actions.every((a) => a.profitAfter <= 0n)).toBe(true);
      if (e.needs.priceRisePct !== null) expect(s({ extraPricePct: e.needs.priceRisePct }).profit >= 0n).toBe(true);
      const c = e.causes.filter((x) => x.code !== "capital"); expect(e.profit < 0n && c.length >= 1 || e.profit >= 0n).toBe(true);
    }
  });
});
