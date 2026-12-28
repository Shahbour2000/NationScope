"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** The range chips update the page in place: the same route with a new range, and no scroll jump. */
export function RangeSwitch({ base, current, ranges, dShort }: { base: string; current: number; ranges: readonly number[]; dShort: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="chips" data-pending={pending ? "true" : undefined}>
      {ranges.map((r) => (
        <button
          key={r}
          type="button"
          className="chipx"
          data-on={r === current}
          aria-pressed={r === current}
          onClick={() => start(() => router.replace(`${base}?range=${r}`, { scroll: false }))}
        >
          {r}{dShort}
        </button>
      ))}
    </div>
  );
}
