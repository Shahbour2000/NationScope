/**
 * Single place where the game's environments are defined.
 * Origins are overridable via env vars; the "/api/v1" prefix lives in exactly one
 * constant and is joined to origin + path in exactly one function (buildApiUrl).
 */
export type ApiEnvironment = "main" | "development";

export const API_PATH_PREFIX_DEFAULT = "/api/v1";

export const ENVIRONMENTS: Record<
  ApiEnvironment,
  { label: string; originVar: string; defaultOrigin: string }
> = {
  // Confirmed working by the project owner (GET /api/v1/units returns real data).
  main: { label: "Main", originVar: "AOW_MAIN_API_ORIGIN", defaultOrigin: "https://app.ageofnations.world" },
  // Testing only. Never selected unless NATIONSCOPE_API_ENV=development.
  development: { label: "Development", originVar: "AOW_DEV_API_ORIGIN", defaultOrigin: "https://dev.ageofnations.world" },
};

/**
 * origin ("https://host") + prefix ("/api/v1") + path ("/units") -> full URL.
 * An empty prefix means the path is already absolute on the host, which is how the game's own
 * client endpoints (tRPC, e.g. the Chronicle) are reached: they sit beside /api/v1, not under it.
 */
export function buildApiUrl(origin: string, prefix: string, path: string): string {
  const repeatsPrefix = prefix !== "" && (path === prefix || path.startsWith(`${prefix}/`));
  if (!path.startsWith("/") || repeatsPrefix) {
    throw new Error("API path must be relative to the prefix and must not repeat it.");
  }
  return `${origin.replace(/\/+$/, "")}${prefix}${path}`;
}

/**
 * Official image sources.
 * - Item icons: {app origin}/items/{itemCode}.webp. Verified in the game itself (the market and inventory pages of
 *   app.ageofnations.world load every good from that path, including equipment tiers such as helmet4/chest2). The
 *   marketing host ageofnations.world serves only a handful of the same files, which is why icons went missing.
 *   AOW_ITEM_ICON_ORIGIN overrides the host; a missing file still falls back to an icon in the UI.
 * - Player, unit, party and company-owner images: relative "/media/..." paths returned by the API, served from the API origin.
 * No country-flag asset has been found in the API or on the public site.
 */
export const ITEM_ICON_BASE = `${(process.env.AOW_ITEM_ICON_ORIGIN ?? ENVIRONMENTS.main.defaultOrigin).replace(/\/+$/, "")}/items`;
