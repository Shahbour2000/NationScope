"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/** The range chips change the range in place. The router replace carries scroll:false, and the position is captured
 *  before the change and restored once the new render is on screen, so the viewport never moves. */
export function RangeSwitch({ base, current, ranges, dShort }: { base: string; current: number; ranges: readonly number[]; dShort: string }) {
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

  return (
    <div className="chips" data-pending={pending ? "true" : undefined}>
      {ranges.map((r) => (
        <button
          key={r}
          type="button"
          className="chipx"
          data-on={r === current}
          aria-pressed={r === current}
          disabled={pending && r !== current}
          onClick={() => {
            if (r === current) return;
            savedY.current = window.scrollY;
            start(() => router.replace(`${base}?range=${r}`, { scroll: false }));
          }}
        >
          {r}{dShort}
        </button>
      ))}
    </div>
  );
}
