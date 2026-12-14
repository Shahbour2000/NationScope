import type { MetadataRoute } from "next";

/**
 * Crawler guidance. The pages themselves are worth indexing; the JSON API, the search
 * form and every query-string variant (`?offset=`, `?scope=`, `?sort=` …) are not.
 *
 * The query-string rule matters most: each variant is a different URL that would be
 * rendered and cached separately, and the page already shows the same data without it.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/search", "/diagnostics", "/*?*"],
      },
    ],
    sitemap: "https://nationscope.vercel.app/sitemap.xml",
  };
}
