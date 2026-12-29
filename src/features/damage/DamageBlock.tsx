import { Icon } from "@/components/Icon";
import { BarHistogram, type BarTip } from "@/components/BarHistogram";

/** The damage block: today against this week and this month, all time beside it, and the week as a histogram.
 *  Every figure and every bar is read from the game's own damage board, so nothing here is derived or guessed. */
export type DamageLabels = { heading: string; figure: string; week: string; month: string; all: string; weekNote: string; note: string; date: string; damage: string; ofWeek: string; notYet: string };

export function DamageBlock({ today, week, month, all, days, format, labels, embedded }: { today: number; week: number; month: number; all: number | null; days: { label: string; value: number; future: boolean; date: string }[]; format: (n: number) => string; labels: DamageLabels; embedded?: boolean }) {
  // The week's own bars: each one names its day and carries the figures the board reports for it. The share of the
  // week is printed only against a week that has a total, and a day still to come says so instead of reading zero.
  const weekTotal = days.reduce((n, d) => n + d.value, 0);
  const share = (v: number) => `${Math.round((v / weekTotal) * 1000) / 10}%`;
  const tips: BarTip[] = days.map((d) => ({
    label: d.label,
    rows: [
      { k: labels.date, v: d.date },
      ...(d.future ? [{ k: labels.damage, v: labels.notYet }] : [
        { k: labels.damage, v: format(d.value) },
        ...(weekTotal > 0 ? [{ k: labels.ofWeek, v: share(d.value) }] : []),
      ]),
    ],
  }));
  const body = (
    <div className="dmgblk">
      <div className="dmgblk-top">
        <span className="dmgblk-fig">
          <span className="dmgblk-flame" aria-hidden="true"><Icon name="war" size={36} /></span>
          <b className="dmgblk-num">{format(today)}</b>
        </span>
        <span className="dmgblk-cap">{labels.figure}</span>
      </div>
      <dl className="dmgblk-sub">
        <div><dt>{labels.week}</dt><dd>{format(week)}</dd></div>
        <div><dt>{labels.month}</dt><dd>{format(month)}</dd></div>
        {all != null ? <div><dt>{labels.all}</dt><dd>{format(all)}</dd></div> : null}
      </dl>
      {days.length ? (
        <>
          <BarHistogram points={days.map((d) => d.value)} labels={days.map((d) => d.label)} tips={tips} heading={labels.week} height={110} format={(v) => format(v)} />
          <p className="hint">{labels.weekNote}</p>
        </>
      ) : null}
    </div>
  );
  if (embedded) return body;
  return (
    <section className="scard" aria-label={labels.heading}>
      <h2 className="scard-h"><span><Icon name="war" size={14} />{labels.heading}</span></h2>
      <p className="sec-note">{labels.note}</p>
      {body}
    </section>
  );
}
