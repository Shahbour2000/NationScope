"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/** The range chips change the range in place. The router replace carries scroll:false, and the position is captured
 *  before the change and restored once the new render is on screen, so the viewport never moves. */
export function RangeSwitch({ base, current, ranges, dShort, available, note }: { base: string; current: number; ranges: readonly number[]; dShort: string; available: number; note: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const savedY = useRef<number | null>(null);

  useEffect(() => {
    if (savedY.current === null) return;
    const y = savedY.current;
    savedY.current = null;
    // Two frames: one for the new tree to paint, one to land after the router's own scroll handling.
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
  }, [current]);

  // A range is only dead when a shorter one already shows the identical window: the API may report fewer days than
  // the range asks for, and then the longer range is the same slice of the same data.
  const windowOf = (r: number) => (available > 0 ? Math.min(r, available) : r);
  const dead = new Set<number>();
  for (const r of ranges) {
    const shorter = ranges.filter((x) => x < r && !dead.has(x));
    if (shorter.some((x) => windowOf(x) === windowOf(r))) dead.add(r);
  }
  return (
    <>
      <div className="chips" data-pending={pending ? "true" : undefined}>
        {ranges.map((r) => {
          const usable = !dead.has(r);
          return (
            <button
              key={r}
              type="button"
              className="chipx"
              data-on={r === current}
              aria-pressed={r === current}
              disabled={!usable || (pending && r !== current)}
              title={usable ? undefined : note.replace("{r}", String(r)).replace("{n}", String(available))}
              onClick={() => {
                if (r === current || !usable) return;
                savedY.current = window.scrollY;
                start(() => router.replace(`${base}?range=${r}`, { scroll: false }));
              }}
            >
              {r}{dShort}
            </button>
          );
        })}
      </div>
      {dead.size > 0 ? <p className="hint" style={{ marginBlockStart: "0.35rem" }}>{note.replace("{r}", String(Math.max(...dead))).replace("{n}", String(available))}</p> : null}
    </>
  );
}
