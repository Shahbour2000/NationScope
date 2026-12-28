/**
 * A calm area chart: four dashed horizontal gridlines, no frame, no vertical rules, the series colour as a vertical
 * gradient (strong at the line, faint at the baseline), and small axis labels. The geometry is drawn in a fixed
 * viewBox and stretched to the box, so one component fits any width.
 */
export function AreaChart({
  points,
  labels,
  height = 190,
  tone = "sec",
  max: maxProp,
  min: minProp,
  format = (n: number) => String(Math.round(n)),
}: {
  /** The series, oldest first. An empty or single-point series draws a flat line rather than a broken chart. */
  points: number[];
  /** Axis labels: first and last are used, plus the middle one when there are three or more. */
  labels?: string[];
  height?: number;
  /** Which of the site's accent colours the series uses. */
  tone?: "sec" | "good" | "bad" | "warm";
  max?: number | null;
  min?: number | null;
  format?: (n: number) => string;
}) {
  const values = points.length ? points : [0];
  const rawMax = maxProp ?? Math.max(...values);
  const rawMin = minProp ?? Math.min(...values);
  const span = rawMax - rawMin || 1;
  const top = rawMax;
  const bottom = rawMin === rawMax ? rawMax - 1 : rawMin;
  const n = values.length;
  const x = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * 800);
  const y = (v: number) => 274 - ((v - bottom) / (top - bottom)) * 262;
  const line = values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L800 274 L0 274 Z`;
  const gridlines = [274, 186.67, 99.33, 12];
  const shown = labels && labels.length ? [labels[0], labels[Math.floor(labels.length / 2)], labels[labels.length - 1]] : [];

  return (
    <figure className="chart" data-tone={tone}>
      {/* The height belongs to the plot, not the figure: the axis labels are a row of their own, so they can never
          spill out of the box and land on whatever follows the chart. */}
      <div className="chart-plot" style={{ blockSize: `${height}px` }}>
        <div className="chart-y" aria-hidden="true">
          <span>{format(top)}</span>
          <span>{format(bottom)}</span>
        </div>
        <svg className="chart-svg" viewBox="0 0 800 300" preserveAspectRatio="none" role="img" aria-hidden="true">
          {gridlines.map((g) => (
            <line key={g} x1="0" x2="800" y1={g} y2={g} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          ))}
          <path className="chart-area" d={area} />
          <path className="chart-line" d={line} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      {shown.length ? (
        <div className="chart-x" aria-hidden="true">
          {shown.map((l, i) => <span key={`${l}-${i}`} data-at={i === 0 ? "start" : i === shown.length - 1 ? "end" : "mid"}>{l}</span>)}
        </div>
      ) : null}
    </figure>
  );
}
