import { unstable_cache } from "next/cache";
import { getConfig, type AppConfig } from "@/lib/config/env";
import { ApiClient, type ApiClientOptions } from "./client";
import { RateLimiter } from "./limiter";

/**
 * Shared cache for resolved API results, keyed by the full request URL (path + query).
 * It lives in Next's data cache, so one fetch and one schema validation serve every
 * serverless instance instead of each instance repeating them on every request.
 *
 * `unstable_cache` needs the Next server runtime's incremental cache, so it is only
 * wired up there; tests and standalone scripts fall back to no caching.
 */
export const cacheWrap: NonNullable<ApiClientOptions["wrap"]> = process.env.NEXT_RUNTIME
  ? (fn, key, ttlMs) =>
      unstable_cache(fn, ["ns-api", key], { revalidate: Math.max(1, Math.round(ttlMs / 1000)) })()
  : (fn) => fn();

interface Holder {
  key: string;
  client: ApiClient;
}

const g = globalThis as unknown as {
  __nationscopeClient?: Holder;
  __nationscopeChronicle?: Holder;
  __nationscopeLimiter?: { key: string; limiter: RateLimiter };
  __nationscopeChronicleLimiter?: { key: string; limiter: RateLimiter };
};

/**
 * The game's client API answers on its own allowance (its responses report 1200 requests a minute,
 * against the 60 the documented API publishes), so the Chronicle gets a separate budget: a page full
 * of battle-name lookups must never eat the allowance the page's real data needs.
 */
const CHRONICLE_MAX_PER_MINUTE = 120;

const configKey = (c: AppConfig): string =>
  `${c.environment}|${c.origin}|${c.pathPrefix}|${c.timeoutMs}|${c.maxRequestsPerMinute}|${c.cacheTtlMs}|${c.staleMaxAgeMs}`;

/** One request budget per process for the documented API, kept under the 60 requests/min it publishes. */
function getLimiter(c: AppConfig): RateLimiter {
  const key = String(c.maxRequestsPerMinute);
  if (g.__nationscopeLimiter?.key !== key) {
    g.__nationscopeLimiter = { key, limiter: new RateLimiter(c.maxRequestsPerMinute) };
  }
  return g.__nationscopeLimiter.limiter;
}

function getChronicleLimiter(): RateLimiter {
  const key = String(CHRONICLE_MAX_PER_MINUTE);
  if (g.__nationscopeChronicleLimiter?.key !== key) {
    g.__nationscopeChronicleLimiter = { key, limiter: new RateLimiter(CHRONICLE_MAX_PER_MINUTE) };
  }
  return g.__nationscopeChronicleLimiter.limiter;
}

function makeClient(c: AppConfig, pathPrefix: string, limiter: RateLimiter): ApiClient {
  return new ApiClient({
    environment: c.environment,
    origin: c.origin,
    pathPrefix,
    timeoutMs: c.timeoutMs,
    cacheTtlMs: c.cacheTtlMs,
    staleMaxAgeMs: c.staleMaxAgeMs,
    limiter,
    wrap: cacheWrap,
  });
}

/** One client (and one cache/limiter) per process and per environment configuration. */
export function getApiClient(): ApiClient {
  const c = getConfig();
  const key = configKey(c);
  if (g.__nationscopeClient?.key !== key) {
    g.__nationscopeClient = { key, client: makeClient(c, c.pathPrefix, getLimiter(c)) };
  }
  return g.__nationscopeClient.client;
}

/**
 * The game's own client endpoints (tRPC) sit at the host root, beside `/api/v1`, and carry data the
 * documented API does not publish — battle names are one. Same origin, timeout, cache and request
 * budget as the documented API; only the path prefix differs.
 */
export function getChronicleClient(): ApiClient {
  const c = getConfig();
  const key = `trpc|${configKey(c)}`;
  if (g.__nationscopeChronicle?.key !== key) {
    g.__nationscopeChronicle = { key, client: makeClient(c, "", getChronicleLimiter()) };
  }
  return g.__nationscopeChronicle.client;
}
