import { unstable_cache } from "next/cache";
import { getConfig } from "@/lib/config/env";
import { ApiClient, type ApiClientOptions } from "./client";
import { RateLimiter } from "./limiter";

const g = globalThis as unknown as { __nationscopeClient?: { key: string; client: ApiClient } };

/**
 * Shared cache for resolved API results, keyed by the full request URL (path + query).
 * It lives in Next's data cache, so one fetch and one schema validation serve every
 * serverless instance instead of each instance repeating them on every request.
 *
 * `unstable_cache` needs the Next server runtime's incremental cache, so it is only
 * wired up there; tests and standalone scripts fall back to no caching.
 */
const wrap: NonNullable<ApiClientOptions["wrap"]> = process.env.NEXT_RUNTIME
  ? (fn, key, ttlMs) =>
      unstable_cache(fn, ["ns-api", key], { revalidate: Math.max(1, Math.round(ttlMs / 1000)) })()
  : (fn) => fn();

/** One client (and one cache/limiter) per process and per environment configuration. */
export function getApiClient(): ApiClient {
  const c = getConfig();
  const key = `${c.environment}|${c.origin}|${c.pathPrefix}|${c.timeoutMs}|${c.maxRequestsPerMinute}|${c.cacheTtlMs}|${c.staleMaxAgeMs}`;
  if (g.__nationscopeClient?.key !== key) {
    g.__nationscopeClient = {
      key,
      client: new ApiClient({
        environment: c.environment,
        origin: c.origin,
        pathPrefix: c.pathPrefix,
        timeoutMs: c.timeoutMs,
        cacheTtlMs: c.cacheTtlMs,
        staleMaxAgeMs: c.staleMaxAgeMs,
        limiter: new RateLimiter(c.maxRequestsPerMinute),
        wrap,
      }),
    };
  }
  return g.__nationscopeClient.client;
}
