import { Icon } from "@/components/Icon";

/** The damage block: damage today against the most any subject of the same kind has dealt today.
 *  Both numbers come from the game's own damage board, so neither is derived or guessed. `embedded`
 *  drops the section wrapper so the block can sit inside a page's existing damage panel. */
export type DamageLabels = { heading: string; note: string; figure: string; ofBest: string; bestToday: string; behind: string; top: string };

export function DamageBlock({ value, best, bestName, format, labels, embedded }: { value: number; best: number; bestName: string | null; format: (n: number) => string; labels: DamageLabels; embedded?: boolean }) {
  const share = best > 0 ? Math.max(0, Math.min(100, Math.round((value / best) * 100))) : 0;
  const gap = Math.max(0, best - value);
  const body = (
    <div className="dmgblk">
      <div className="dmgblk-row">
        <div className="dmgblk-left">
          <span className="dmgblk-fig">
            <span className="dmgblk-flame" aria-hidden="true"><Icon name="war" size={36} /></span>
            <b className="dmgblk-num">{format(value)}</b>
          </span>
          <span className="dmgblk-cap">{labels.figure}</span>
        </div>
        <div className="dmgblk-right">
          <b className="dmgblk-pct">{share}%</b>
          <span className="dmgblk-of">{labels.ofBest}</span>
        </div>
      </div>
      <div className="dmgblk-pill" aria-hidden="true"><i style={{ inlineSize: `${share}%` }} /></div>
      <div className="dmgblk-notes">
        <span className="dmgblk-zero">0</span>
        <span className="dmgblk-mid">{gap > 0 && bestName ? labels.behind.replace("{gap}", format(gap)).replace("{name}", bestName) : labels.top}</span>
        <span className="dmgblk-best"><b>{format(best)}</b> {labels.bestToday}</span>
      </div>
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
