import type { MetadataRoute } from "next";

/**
 * The canonical entry points, so a crawler spends its budget on these instead of on
 * every filtered and paginated variant of them. Detail pages (countries, players,
 * alliances, regions) are left to ordinary discovery: listing a few hundred of them
 * would mean fetching the game API at build time.
 *
 * Everything is listed as `daily`. These pages render per request, so a crawler that
 * comes back hourly costs CPU for data that has not moved, and hourly hints only
 * encourage that. Daily is the honest cadence for a site whose figures refresh every
 * few minutes but whose pages are not news.
 */
const BASE = (process.env.NATIONSCOPE_SITE_URL ?? "https://nationscope.vercel.app").replace(/\/+$/, "");

const ROUTES: { path: string; changeFrequency: "daily"; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/countries", changeFrequency: "daily", priority: 0.9 },
  { path: "/alliances", changeFrequency: "daily", priority: 0.8 },
  { path: "/regions", changeFrequency: "daily", priority: 0.8 },
  { path: "/wars", changeFrequency: "daily", priority: 0.8 },
  { path: "/battles", changeFrequency: "daily", priority: 0.8 },
  { path: "/tournaments", changeFrequency: "daily", priority: 0.7 },
  { path: "/units", changeFrequency: "daily", priority: 0.7 },
  { path: "/contracts", changeFrequency: "daily", priority: 0.6 },
  { path: "/history", changeFrequency: "daily", priority: 0.6 },
  { path: "/parties", changeFrequency: "daily", priority: 0.6 },
  { path: "/laws", changeFrequency: "daily", priority: 0.6 },
  { path: "/economy", changeFrequency: "daily", priority: 0.6 },
  { path: "/economy/engine", changeFrequency: "daily", priority: 0.5 },
  { path: "/market", changeFrequency: "daily", priority: 0.6 },
  { path: "/equipment", changeFrequency: "daily", priority: 0.5 },
  { path: "/equipment-floor", changeFrequency: "daily", priority: 0.6 },
  { path: "/companies", changeFrequency: "daily", priority: 0.5 },
  { path: "/company-stats", changeFrequency: "daily", priority: 0.5 },
  { path: "/jobs", changeFrequency: "daily", priority: 0.5 },
  { path: "/rankings/playerDamage", changeFrequency: "daily", priority: 0.5 },
  { path: "/rankings/countryDamage", changeFrequency: "daily", priority: 0.5 },
  { path: "/articles", changeFrequency: "daily", priority: 0.5 },
  { path: "/game", changeFrequency: "daily", priority: 0.4 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((r) => ({
    url: `${BASE}${r.path}`,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
