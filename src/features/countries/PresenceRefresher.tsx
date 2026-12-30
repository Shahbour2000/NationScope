"use client";

import { useEffect } from "react";

/**
 * Asks for a fresh presence snapshot when the page had none to show. The request is fire-and-forget:
 * the numbers appear on the next visit, with the time they were computed, never a guess in the meantime.
 */
export function PresenceRefresher({ countryId, stale }: { countryId: string; stale: boolean }) {
  useEffect(() => {
    if (!stale) return;
    const controller = new AbortController();
    fetch(`/api/countries/${encodeURIComponent(countryId)}/presence`, { signal: controller.signal }).catch(() => {});
    return () => controller.abort();
  }, [countryId, stale]);
  return null;
}
