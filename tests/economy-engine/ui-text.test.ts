import { describe, expect, it } from "vitest";
import { actionText, causeText, cardLine, recText } from "@/features/economy-engine/ui/CompaniesTab";
import { TEXT } from "@/features/economy-engine/ui/text";
import type { Action, Cause, Explanation } from "@/features/economy-engine/domain/explain";

const causes: Cause[] = [
  { code: "ingredients", weight: 5n, revenue: 100n, ingredients: 300n }, { code: "labour", weight: 5n, marginBeforeLabour: 50n, labour: 180n }, { code: "labour", weight: 5n, marginBeforeLabour: -50n, labour: 180n },
  { code: "taxes", weight: 5n, taxes: 90n, profitWithoutTaxes: 10n }, { code: "unsold", weight: 5n, unsoldUnits: 35, producedUnits: 100, sharePct: 35, lostRevenue: 40n }, { code: "capital", weight: 0n, affordablePP: 10n, neededPP: 100n },
];
const actions: Action[] = [{ kind: "wage", wage: 1500n, profitAfter: 5n, delta: 10n }, { kind: "own-work", profitAfter: 5n, delta: 10n }, { kind: "pause", profitAfter: 0n, delta: 10n }, { kind: "switch", item: "steel", wage: 1n, profitAfter: 5n, delta: 10n }];
describe("explanation sentences are complete in English and Arabic", () => {
  for (const loc of ["en", "ar"] as const) {
    const t = TEXT[loc]; const nm = (c: string) => c;
    it(`${loc}: no unfilled placeholder, real numbers appear`, () => {
      for (const c of causes) { const x = causeText(c, t); expect(x).not.toMatch(/[{}]/); expect(x.length).toBeGreaterThan(10); }
      for (const a of actions) { const x = actionText(a, t, nm); expect(x).not.toMatch(/[{}]/); }
      expect(causeText(causes[0]!, t)).toContain("0.0300"); expect(causeText(causes[4]!, t)).toContain("35");
      expect(actionText(actions[0]!, t, nm)).toContain("0.1500");
      for (const r of [{ kind: "offer-wage", severity: "good", scenario: "balanced", wage: 1500n, profit: 100n }, { kind: "automation", severity: "good", paybackDays: 12, cost: 500n }, { kind: "unsold", severity: "warn", unsold: 3, produced: 10 }, { kind: "capital-short", severity: "warn", affordablePP: 1n, neededPP: 2n }, { kind: "storage", severity: "warn", cost: null }, { kind: "no-capacity", severity: "info" }] as const) expect(recText(r, t)).not.toMatch(/[{}]/);
    });
    it(`${loc}: company card line names the main reason and the best action`, () => {
      const e = { status: "loss", causes: [causes[1]!], actions: [actions[0]!] } as unknown as Explanation;
      expect(cardLine(e, t)).toEqual({ text: `${t.why.card.labour} → ${t.why.card.act.wage}`, bad: true });
      expect(cardLine({ status: "profit" } as Explanation, t)).toEqual({ text: t.why.card.fine, bad: false }); expect(cardLine({ status: "idle" } as Explanation, t).bad).toBe(false);
    });
  }
  it("the generic 'Not profitable. Wait, change product...' message is gone from both languages", () => {
    const all = JSON.stringify(TEXT); expect(all).not.toContain("Wait, change product"); expect(all).not.toContain("غير مربح بأسعار اليوم. انتظر");
  });
});
