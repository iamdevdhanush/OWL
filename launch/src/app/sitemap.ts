import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["/", "/features/", "/architecture/", "/install/", "/docs/"];
  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date("2026-12-22T00:00:00Z"),
    changeFrequency: "weekly",
    priority: route === "/" ? 1.0 : 0.8,
  }));
}

