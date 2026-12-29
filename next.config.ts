import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The economy's views live under one page each, so every path they used to answer on points at the merged page.
  // A path-only destination keeps whatever query the old link carried, so a filtered link still arrives filtered.
  async redirects() {
    return [
      { source: "/equipment", destination: "/economy/equipment", permanent: false },
      { source: "/equipment-floor", destination: "/economy/equipment/floor", permanent: false },
      { source: "/jobs", destination: "/economy/jobs", permanent: false },
      { source: "/economy/employment", destination: "/economy/jobs/employment", permanent: false },
      { source: "/companies", destination: "/economy/companies", permanent: false },
      { source: "/company-stats", destination: "/economy/companies/stats", permanent: false },
      { source: "/economy/citizens", destination: "/economy/companies/citizens", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
