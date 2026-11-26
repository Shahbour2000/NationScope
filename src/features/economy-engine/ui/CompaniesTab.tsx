"use client";
import { Icon } from "@/components/Icon";
import { mainCause, type Action, type Cause, type Explanation, type Limit } from "../domain/explain";
import type { Rec } from "../domain/recommendations";
import { SCENARIO_ORDER, type Reason, type ScenarioId } from "../domain/salary";
import type { CompanyView, Controls } from "../view";
import { goldText } from "../domain/fixed";
import { CurveChart, EvTag, FlowBars, ItemIcon, Spark, money, pct, tone } from "./parts";
import { fmt, type Text } from "./text";
import s from "./engine.module.css";

type Set = <K extends keyof Controls>(k: K, x: Controls[K]) => void;
const signed = (v: bigint): string => `${v > 0n ? "+" : ""}${money(v)}`;

export function recText(r: Rec, t: Text): string {
  switch (r.kind) {
    case "offer-wage": return fmt(t.rec["offer-wage"], { w: money(r.wage), s: t.scen[r.scenario], p: money(r.profit) });
    case "automation": return fmt(t.rec.automation, { c: money(r.cost), d: r.paybackDays.toFixed(0) });
    case "unsold": return fmt(t.rec.unsold, { u: r.unsold, n: r.produced });
    case "capital-short": return fmt(t.rec["capital-short"], { a: r.affordablePP.toString(), n: r.neededPP.toString() });
    default: return t.rec[r.kind];
  }
}
export function causeText(c: Cause, t: Text): string {
  switch (c.code) {
    case "ingredients": return fmt(t.why.cause.ingredients, { i: money(c.ingredients), r: money(c.revenue), d: money(c.ingredients - c.revenue) });
    case "labour": return c.marginBeforeLabour >= 0n ? fmt(t.why.cause.labourPlus, { m: money(c.marginBeforeLabour), l: money(c.labour) }) : fmt(t.why.cause.labourMinus, { l: money(c.labour) });
    case "taxes": return fmt(t.why.cause.taxes, { t: money(c.taxes), p: money(c.profitWithoutTaxes) });
    case "unsold": return fmt(t.why.cause.unsold, { u: c.unsoldUnits, n: c.producedUnits, s: Math.round(c.sharePct), c: money(c.lostRevenue) });
    case "capital": return fmt(t.why.cause.capital, { a: c.affordablePP.toString(), n: c.neededPP.toString() });
  }
}
export function actionText(a: Action, t: Text, nm: (c: string) => string): string {
  const base = { p: money(a.profitAfter), d: signed(a.delta) };
  switch (a.kind) {
    case "wage": return fmt(t.why.act.wage, { ...base, w: money(a.wage) });
    case "switch": return fmt(t.why.act.switch, { ...base, i: nm(a.item) });
    default: return fmt(t.why.act[a.kind], base);
  }
}
const limitText = (l: Limit, t: Text): string => (l.code === "negative-value" ? fmt(t.why.limits["negative-value"], { v: money(l.valuePerPoint) }) : fmt(t.why.limits["legal-minimum"], { m: money(l.minimum), v: money(l.valuePerPoint) }));
const reasonText = (r: Reason, t: Text): string => (r.code === "anchor" ? fmt(t.r.anchor, { p: r.percentile }) : r.code === "capped" ? fmt(t.r.capped, { c: r.capPct }) : t.r[r.code]);

/** One line for a company card: the main reason when losing, the best action otherwise. */
export function cardLine(e: Explanation, t: Text): { text: string; bad: boolean } {
  if (e.status === "idle") return { text: t.why.card.idle, bad: false };
  if (e.status === "profit") return { text: t.why.card.fine, bad: false };
  const c = mainCause(e); const a = e.actions[0];
  return { text: [c ? t.why.card[c.code] : null, a ? `→ ${t.why.card.act[a.kind]}` : null].filter(Boolean).join(" "), bad: true };
}

export function CompanyList({ views, sel, setSel, scen, t, names }: { views: (CompanyView | null)[]; sel: number; setSel: (i: number) => void; scen: ScenarioId; t: Text; names: Record<string, string> }) {
  return (
    <div className={s.cards}>
      {views.map((v, i) => {
        if (!v) return null;
        const e = v.explanations[scen]; const line = cardLine(e, t);
        return (
          <button key={v.state.id} type="button" className={s.card} aria-pressed={i === sel} onClick={() => setSel(i)}>
            <div className={s.head}><ItemIcon code={v.state.itemCode} /><div style={{ minInlineSize: 0 }}><strong>{names[v.state.itemCode] ?? v.state.itemCode}</strong><div className={s.sub} dir="auto">{v.state.name}</div></div></div>
            <div className={`${s.big} ${tone(e.status === "idle" ? null : e.profit)}`}>{e.status === "idle" ? "-" : signed(e.profit)} <span className={s.sub}>{t.co.profitDay}</span></div>
            <div className={`${s.sub} ${line.bad ? s.loss : s.gain}`}>{line.text}</div>
          </button>
        );
      })}
    </div>
  );
}

function Verdict({ v, e, t, nm, set, onSeeProduct }: { v: CompanyView; e: Explanation; t: Text; nm: (c: string) => string; set: Set; onSeeProduct: () => void }) {
  const loss = e.status === "loss"; const main = mainCause(e);
  const shownRecs = v.recs.filter((r) => !(r.kind === "automation" && r.severity !== "good")); // a slow payback stays in the details
  const others = e.causes.filter((c) => c !== main && c.code !== "capital" || (c.code === "capital" && c !== main)).slice(0, 2);
  const apply = (a: Action) => {
    if (a.kind === "wage") set("customWage", goldText(a.wage, 4));
    else if (a.kind === "own-work") set("workers", 0);
    else if (a.kind === "pause") { set("workers", 0); set("ownPPPerDay", 0); }
    else onSeeProduct();
  };
  if (e.status === "idle") return <div className={s.banner}><p>{t.why.idle}</p></div>;
  return (
    <section className={`${s.verdict} ${loss ? s.lossV : s.gainV}`} aria-label={loss ? t.why.lossTitle : t.why.profitTitle}>
      <div className={s.vhead}><span className={`${s.big} ${tone(e.profit)}`}>{fmt(loss ? t.why.lossTitle : t.why.profitTitle, { g: money(e.profit < 0n ? -e.profit : e.profit) })}</span></div>
      <FlowBars parts={e.parts} profit={e.profit} labels={t.why.flow} unit={t.gold} />
      {loss && main && (
        <div className={s.reason}><h4>{t.why.main}</h4><p>{causeText(main, t)}</p>
          {others.length > 0 && <><h4>{t.why.also}</h4>{others.map((c) => <p key={c.code}>{causeText(c, t)}</p>)}</>}
        </div>
      )}
      {loss && e.unsoldCost > 0n && <p className={s.note}>{fmt(t.why.verdict.theory, { t: money(e.theoreticalProfit), r: money(e.profit) })}</p>}
      {loss && (
        <div className={s.reason}>
          <h4>{t.why.needs}</h4>
          <p>{[e.needs.priceRisePct !== null ? fmt(t.why.needsPrice, { p: e.needs.priceRisePct }) : t.why.needsNone, e.needs.maxWage !== null ? fmt(t.why.needsWage, { w: money(e.needs.maxWage) }) : null].filter(Boolean).join(" · ")}</p>
          {e.limits.map((l) => <p key={l.code} className={s.note}>{limitText(l, t)}</p>)}
        </div>
      )}
      {loss && (
        <div className={s.reason}>
          <h4>{t.why.actions}</h4>
          {e.verdict === "none" && <p className={s.note}>{t.why.verdict.none}</p>}
          {e.verdict === "stop-only" && <p className={s.note}>{t.why.verdict["stop-only"]}</p>}
          <ul className={s.actionList}>
            {e.actions.slice(0, 3).map((a, i) => (
              <li key={`${a.kind}${"item" in a ? a.item : ""}`} className={`${s.actionItem} ${i === 0 ? s.first : ""}`}>
                <span>{actionText(a, t, nm)}</span>
                <button type="button" className={s.btn} onClick={() => apply(a)}>{a.kind === "switch" ? t.why.seeProduct : t.why.try}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!loss && shownRecs.length > 0 && <div className={s.recs}>{shownRecs.slice(0, 3).map((r, i) => <div key={i} className={`${s.banner} ${s[r.severity]}`}><Icon name={r.severity === "good" ? "coins" : "trend"} size={18} /><p>{recText(r, t)}</p></div>)}</div>}
    </section>
  );
}

export function CompanyDetail({ v, c, set, reset, dirty, t, names, onSeeProduct }: { v: CompanyView; c: Controls; set: Set; reset: () => void; dirty: boolean; t: Text; names: Record<string, string>; onSeeProduct: () => void }) {
  const nm = (x: string) => names[x] ?? x;
  const a = v.analysis, m = v.market; const scen = c.scenario; const e = v.explanations[scen];
  const cur = a.outcomes.find((o) => o.rec.id === scen);
  const same = a.ok && new globalThis.Set(a.outcomes.map((o) => o.rec.wage.toString())).size === 1;
  const maxAbs = Math.max(1, ...a.outcomes.map((o) => Math.abs(Number(o.plan.profit))));
  const showUp = v.recs.some((r) => (r.kind === "automation" && r.severity === "good") || r.kind === "storage");
  return (
    <div className={s.root}>
      <div className={s.head}><ItemIcon code={v.state.itemCode} size={40} /><div><h2 style={{ margin: 0 }}>{nm(v.state.itemCode)}</h2><span className={s.sub} dir="auto">{v.state.name}</span></div><span className={s.statusChip}><EvTag e={a.confidence} t={t} /></span></div>
      {!a.ok && <div className={s.err} role="alert">{a.problems.map((p) => t.problems[p]).join(" ")}</div>}
      {a.notes.map((x) => <div key={x} className={`${s.banner} ${s.warn}`}><p>{t.notes[x as keyof Text["notes"]] ?? x}</p></div>)}
      {v.workers.skillLevel === null && <div className={`${s.banner} ${s.warn}`}><p>{t.co.skillMissing}</p></div>}
      {a.ok && <Verdict v={v} e={e} t={t} nm={nm} set={set} onSeeProduct={onSeeProduct} />}

      {a.ok && (
        <section className={s.root} aria-label={t.co.wageTitle}>
          <h3 style={{ margin: 0 }}>{t.co.wageTitle}</h3>
          {same ? <p className={s.note}>{fmt(t.co.sameWage, { w: money(a.outcomes[0]!.rec.wage) })}</p> : (
            <div className={s.seg}>
              {SCENARIO_ORDER.map((id) => {
                const o = a.outcomes.find((x) => x.rec.id === id)!;
                return (
                  <button key={id} type="button" className={s.segBtn} aria-pressed={scen === id} onClick={() => set("scenario", id)}>
                    <strong>{t.co[id]}</strong><span className={s.big} style={{ fontSize: "1.15rem" }}>{money(o.rec.wage)}</span>
                    <span className={tone(o.plan.profit)}>{signed(o.plan.profit)} <span className={s.sub}>{t.co.profitDay}</span></span>
                    <div className={s.meter}><i className={o.plan.profit >= 0n ? s.gainbar : s.lossbar} style={{ inlineSize: `${Math.max(2, (Math.abs(Number(o.plan.profit)) / maxAbs) * 100)}%` }} /></div>
                  </button>
                );
              })}
            </div>
          )}
          {cur && !same && <ul className={s.why}>{cur.rec.reasons.map((r, i) => <li key={i}>{reasonText(r, t)}</li>)}</ul>}
        </section>
      )}

      <section className={s.panel2}>
        <div className={s.bar}><h3>{t.co.whatIf}</h3>{dirty && <button type="button" className={s.btn} onClick={reset}>{t.why.reset}</button>}</div>
        {cur && <p style={{ margin: 0 }}>{t.why.nowProfit}: <strong className={tone(v.custom ? v.custom.plan.profit : cur.plan.profit)}>{signed(v.custom ? v.custom.plan.profit : cur.plan.profit)}</strong>{v.custom ? <span className={s.sub}> ({t.co.yourWage} {money(v.custom.wage)} · {pct(v.custom.plan.marginBp)})</span> : null}</p>}
        <div className={s.two}>
          <label className={s.ctl}>{t.co.workers}: <output>{c.workers}</output><input className={s.range} type="range" min={0} max={30} value={Math.min(30, c.workers)} onChange={(ev) => set("workers", Number(ev.target.value))} /></label>
          <label className={s.ctl}>{t.co.priceShift}: <output>{c.priceShiftPct > 0 ? "+" : ""}{c.priceShiftPct}%</output><input className={s.range} type="range" min={-50} max={100} value={c.priceShiftPct} onChange={(ev) => set("priceShiftPct", Number(ev.target.value))} /></label>
          <label className={s.ctl}>{t.co.yourWage}<input className={s.input} inputMode="decimal" value={c.customWage} placeholder="0.1500" onChange={(ev) => set("customWage", ev.target.value)} /></label>
        </div>
        <details className={s.details}>
          <summary>{t.co.more}</summary>
          <div>
            <label className={s.ctl}>{t.co.ownPP}<input className={s.input} type="number" min={0} value={c.ownPPPerDay} onChange={(ev) => set("ownPPPerDay", Math.max(0, Number(ev.target.value) || 0))} /></label>
            <label className={s.ctl}>{t.co.sellMode}<select className={s.input} value={c.sellMode} onChange={(ev) => set("sellMode", ev.target.value === "patient" ? "patient" : "instant")}><option value="instant">{t.co.instant}</option><option value="patient">{t.co.patient}</option></select></label>
            <label className={s.ctl}>{t.co.absorb}: <output>{c.absorbSharePct}</output><input className={s.range} type="range" min={1} max={100} value={c.absorbSharePct} onChange={(ev) => set("absorbSharePct", Number(ev.target.value))} /></label>
            <label className={s.ctl}>{t.co.capital}<input className={s.input} inputMode="decimal" value={c.capital} onChange={(ev) => set("capital", ev.target.value)} /></label>
            {SCENARIO_ORDER.map((id) => <label key={id} className={s.ctl}>{t.co.caps} · {t.co[id]}: <output>{c.caps[id]}</output><input className={s.range} type="range" min={10} max={100} value={c.caps[id]} onChange={(ev) => set("caps", { ...c.caps, [id]: Number(ev.target.value) })} /></label>)}
            {a.ok && v.curve.length > 1 && <><strong>{t.co.curveTitle}</strong><CurveChart curve={v.curve} label={t.co.curveTitle} marks={a.outcomes.map((o) => ({ wage: o.rec.wage, profit: o.plan.profit, label: t.co[o.rec.id] }))} /><p className={s.note}>{t.co.curveHint}</p></>}
          </div>
        </details>
      </section>

      {showUp && v.upgrades.length > 0 && (
        <section className={s.panel2}><h3>{t.co.upgradeTitle}</h3>{v.upgrades.map((u) => <Upgrade key={u.code} u={u} t={t} />)}</section>
      )}

      <details className={s.details}>
        <summary>{t.co.marketTitle} · {t.co.details}</summary>
        <div>
          <dl className={s.kv}>
            <dt>{t.co.vwap}</dt><dd>{money(m.vwap7d)}</dd><dt>{t.co.perDay}</dt><dd>{m.unitsPerDay === null ? "-" : Math.round(m.unitsPerDay)}</dd>
            <dt>{t.co.supply}</dt><dd>{t.sup[m.supply]}</dd><dt>{t.co.trend}</dt><dd className={m.trendPct === null ? "" : m.trendPct >= 0 ? s.gain : s.loss}>{m.trendPct === null ? "-" : `${m.trendPct > 0 ? "+" : ""}${m.trendPct.toFixed(1)}%`}</dd>
            <dt>{t.co.volatility}</dt><dd>{m.volatilityPct === null ? "-" : `${m.volatilityPct.toFixed(1)}%`}</dd>
          </dl>
          {v.sparkSource === "trades" && <><Spark points={v.spark} label={t.co.priceRecent} /><p className={s.note}>{t.co.priceRecent}</p></>}
          <p className={s.note}>{t.supNote}</p>
          {!showUp && v.upgrades.length > 0 && <><strong>{t.co.upgradeTitle}</strong>{v.upgrades.map((u) => <Upgrade key={u.code} u={u} t={t} />)}</>}
          <p className={s.note}>{t.co.stored}: {v.state.storedPP?.toString() ?? "-"}/{v.state.capacityPP?.toString() ?? "-"} · {t.co.engineDay}: {v.state.enginePerDay ?? "-"} · {t.co.bonus}: {v.state.bonusTotalPct}% · {t.co.skill}: {v.workers.skillLevel ?? "-"} <EvTag e={v.workers.skillEvidence} t={t} /> · {t.co.ppShift}: {v.workers.ppPerShiftWithBonus} · {t.co.shifts}: {v.workers.shiftsPerDay}</p>
          {a.ok && <div className={s.scroll}><table className={s.tbl}>
            <thead><tr><th />{a.outcomes.map((o) => <th key={o.rec.id} className={s.num}>{t.co[o.rec.id]}</th>)}</tr></thead>
            <tbody>{DETAIL_ROWS(t).map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{a.outcomes.map((o) => <td key={o.rec.id} className={s.num}>{f(o)}</td>)}</tr>)}</tbody>
          </table></div>}
          <strong>{t.caveatsTitle}</strong><ul className={s.why}>{t.caveats.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </details>
    </div>
  );
}

function Upgrade({ u, t }: { u: CompanyView["upgrades"][number]; t: Text }) {
  return (
    <div className={s.card}>
      <div className={s.head}><Icon name="tool" size={18} /><strong>{u.code === "automatedEngine" ? t.co.engine : t.co.storage}</strong><span className={s.sub}>{u.fromLevel} → {u.toLevel}</span></div>
      <div className={s.sub}>{t.co.costLabel}: {u.cost === null ? t.co.priceMissing : `${money(u.cost)} ${t.gold}`}</div>
      {u.code === "automatedEngine"
        ? <div className={u.paybackDays !== null && u.paybackDays <= 30 ? s.gain : ""}>{fmt(t.co.extraPP, { n: u.gain })}{u.paybackDays !== null ? ` · ${fmt(t.co.payback, { d: u.paybackDays.toFixed(0) })}` : ""}</div>
        : <div>{fmt(t.co.extraCap, { n: u.gain })} · <span className={u.binding ? s.warnTag : s.muted}>{u.binding === null ? "-" : u.binding ? t.co.storeFull : t.co.storeRoom}</span></div>}
    </div>
  );
}

type Outcome = CompanyView["analysis"]["outcomes"][number];
const DETAIL_ROWS = (t: Text): [string, (o: Outcome) => string][] => [
  [t.co.perPoint, (o) => money(o.rec.wage)], [t.co.workerShift, (o) => money(o.workerNetPerShift)], [t.co.salaries, (o) => money(o.plan.labourCost, 2)],
  [t.co.unitsMade, (o) => String(o.plan.unitsAfterProductionTax)], [t.co.revenue, (o) => money(o.plan.netRevenue, 2)], [t.co.inputs, (o) => money(o.plan.ingredientCost, 2)],
  [t.co.profitDay, (o) => money(o.plan.profit, 2)], [t.co.margin, (o) => pct(o.plan.marginBp)], [t.co.breakEven, (o) => money(o.plan.breakEvenPrice)],
];
