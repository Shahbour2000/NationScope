"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Messages } from "@/i18n/messages";
import teaGlass from "../../tea-glass.png";
import { SUPPORT_URL } from "@/lib/support";
import { Icon } from "./Icon";

/** Last time the card was shown (the 7-day cooldown) and this visit's dismissal. */
const SHOWN_KEY = "ns_tea_shown_at";
const DISMISSED_KEY = "ns_tea_dismissed";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** A minute on the site or half the page read, whichever comes first, and never before 15 seconds. */
const IDLE_MS = 60_000;
const MIN_DWELL_MS = 15_000;
const SCROLL_SHARE = 0.5;

function lastShown(): number | null {
  try {
    const value = Number(localStorage.getItem(SHOWN_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}
function dismissedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}
function remember(kind: "shown" | "dismissed") {
  try {
    if (kind === "shown") localStorage.setItem(SHOWN_KEY, String(Date.now()));
    else {
      sessionStorage.setItem(DISMISSED_KEY, "1");
      localStorage.setItem(SHOWN_KEY, String(Date.now()));
    }
  } catch {
    // Storage can be blocked; the card still shows once and closes normally.
  }
}

/**
 * The support card. It is never a nag: it waits for real browsing (a minute on the site or half
 * the page read), shows once per visit, and stays away for a week after the last time it appeared
 * or was closed. The footer carries the support link on every page regardless.
 */
export function SupportNudge({ labels }: { labels: Messages["support"] }) {
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  const reveal = useCallback(() => {
    if (shown.current) return;
    shown.current = true;
    setOpen(true);
    remember("shown");
  }, []);

  useEffect(() => {
    const startedAt = Date.now();
    const last = lastShown();
    if (last !== null && startedAt - last < WEEK_MS) return;
    if (dismissedThisVisit()) return;
    const timer = window.setTimeout(reveal, IDLE_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0 || window.scrollY / max < SCROLL_SHARE) return;
      if (Date.now() - startedAt < MIN_DWELL_MS) return;
      reveal();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reveal]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open) return null;

  function close() {
    setOpen(false);
    remember("dismissed");
  }

  return (
    <aside className="tea-nudge" aria-label={labels.title}>
      <button type="button" className="tea-close" onClick={close} aria-label={labels.close}>
        <Icon name="close" size={15} />
      </button>
      <img className="tea-art" src={teaGlass.src} alt="" width={30} height={38} />
      <div className="tea-copy">
        <p className="tea-title">{labels.title}</p>
        <p className="tea-body">{labels.body}</p>
        <div className="tea-actions">
          <a className="tea-cta" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" onClick={close}>
            {labels.cta}
          </a>
          <button type="button" className="tea-later" onClick={close}>{labels.later}</button>
        </div>
      </div>
    </aside>
  );
}
