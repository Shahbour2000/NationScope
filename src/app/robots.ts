import type { MetadataRoute } from "next";

/**
 * Crawler guidance. The pages themselves are worth indexing; the JSON API, the search
 * form and every query-string variant (`?offset=`, `?scope=`, `?sort=` …) are not.
 *
 * The query-string rule matters most: each variant is a different URL that would be
 * rendered and cached separately, and the page already shows the same data without it.
 *
 * Meta's crawlers are turned away outright. Every page is rendered per request, so their
 * re-crawls cost real Active CPU and bring no visitors: 7.2k hits from meta-webindexer and
 * 507 from meta-externalagent in twelve hours on 26 Dec 2026. A firewall rule denies them
 * as well; this keeps them out if that rule is ever removed.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: ["meta-webindexer", "meta-externalagent"],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/search", "/diagnostics", "/*?*"],
      },
    ],
    sitemap: "https://nationscope.vercel.app/sitemap.xml",
  };
}
