/** A daily histogram: one bar per day, scaled from zero, the last bar carrying the accent. No frame, no vertical rules. */
export function BarHistogram({ points, labels, height = 150, format = (n: number) => String(Math.round(n)) }: { points: number[]; labels?: string[]; height?: number; format?: (n: number) => string }) {
  const values = points.length ? points : [0];
  const max = Math.max(...values, 1);
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? first;
  const shown = labels && labels.length ? [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]].filter((l): l is string => typeof l === "string") : [];
  return (
    <figure className="barhist">
      <div className="barhist-plot" style={{ blockSize: `${height}px` }} role="img" aria-label={`${format(first)} to ${format(last)}`}>
        {values.map((v, i) => (
          <span key={i} data-last={i === values.length - 1 ? "true" : undefined} style={{ blockSize: `${Math.max(2, Math.round((v / max) * 100))}%` }} />
        ))}
      </div>
      {shown.length ? (
        <div className="barhist-x" aria-hidden="true">
          {shown.map((l, i) => <span key={`${l}-${i}`} data-at={i === 0 ? "start" : i === shown.length - 1 ? "end" : "mid"}>{l}</span>)}
        </div>
      ) : null}
    </figure>
  );
}
