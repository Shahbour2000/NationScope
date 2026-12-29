"use client";

import { useState } from "react";

export interface BarTip { label: string; rows: { k: string; v: string }[] }

/** A daily histogram: one bar per day, scaled from zero, the last bar carrying the accent. No frame, no vertical rules.
 *  When `tips` is given the bar answers a pointer or a finger: it lights up and shows that day's figures above itself. */
export function BarHistogram({ points, labels, height = 150, format = (n: number) => String(Math.round(n)), tips, heading }: {
  points: number[];
  labels?: string[];
  height?: number;
  format?: (n: number) => string;
  tips?: BarTip[];
  heading?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const values = points.length ? points : [0];
  const max = Math.max(...values, 1);
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? first;
  const shown = labels && labels.length ? [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]].filter((l): l is string => typeof l === "string") : [];
  return (
    <figure className="barhist">
      <div className="barhist-plot" style={{ blockSize: `${height}px` }} role="group" aria-label={heading ?? `${format(first)} to ${format(last)}`}>
        {values.map((v, i) => {
          const style = { blockSize: `${Math.max(2, Math.round((v / max) * 100))}%` };
          const tip = tips?.[i];
          const lit = i === values.length - 1 ? "true" : undefined;
          if (!tip) return <span key={i} className="bh-bar" data-last={lit} style={style} />;
          return (
            <button
              key={i}
              type="button"
              className="bh-bar"
              data-last={lit}
              data-open={open === i ? "true" : undefined}
              style={style}
              aria-label={`${tip.label}: ${tip.rows.map((r) => `${r.k} ${r.v}`).join(", ")}`}
              onMouseEnter={() => setOpen(i)}
              onMouseLeave={() => setOpen((o) => (o === i ? null : o))}
              onFocus={() => setOpen(i)}
              onBlur={() => setOpen((o) => (o === i ? null : o))}
              onClick={() => setOpen((o) => (o === i ? null : i))}
            >
              <span className="bh-tip" aria-hidden="true">
                <span className="bh-tip-h">{tip.label}</span>
                <span className="bh-tip-rows">{tip.rows.map((r) => <span key={r.k}><span>{r.k}</span><b>{r.v}</b></span>)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {shown.length ? (
        <div className="barhist-x" aria-hidden="true">
          {shown.map((l, i) => <span key={`${l}-${i}`} data-at={i === 0 ? "start" : i === shown.length - 1 ? "end" : "mid"}>{l}</span>)}
        </div>
      ) : null}
    </figure>
  );
}
