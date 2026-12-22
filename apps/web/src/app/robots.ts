import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://owl.dev";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features/", "/architecture/", "/install/", "/docs/"],
        disallow: ["/console/"],
      },
      {
        userAgent: "OAI-SearchBot",
        allow: ["/", "/features/", "/architecture/", "/install/", "/docs/"],
        disallow: ["/console/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

