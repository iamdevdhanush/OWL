import type { MetadataRoute } from "next";
import { HAS_CONFIGURED_SITE_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
      {
        // Eligible for ChatGPT Search discovery
        userAgent: "OAI-SearchBot",
        allow: "/",
      },
      {
        // Configured separately from OAI-SearchBot
        userAgent: "GPTBot",
        allow: ["/", "/features/", "/architecture/", "/install/", "/docs/"],
      },
    ],
    ...(HAS_CONFIGURED_SITE_URL ? { sitemap: `${SITE_URL}/sitemap.xml` } : {}),
  };
}

