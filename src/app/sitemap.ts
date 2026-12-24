import { MetadataRoute } from "next";
import { getAllPages } from "@/lib/seo/registry";

const BASE_URL = "https://pairfect.site";

// Use a fixed date so search engines don't think content changes on every request
const LAST_UPDATED = new Date("2026-12-23");

export default function sitemap(): MetadataRoute.Sitemap {
  const seoPages = getAllPages()
    .filter((page) => page.indexable !== false)
    .map((page) => ({
      url: `${BASE_URL}/${page.slug}`,
      lastModified: LAST_UPDATED,
      changeFrequency: "monthly" as const,
      priority: page.slug.startsWith("glossary/") ? 0.6 : 0.8,
    }));

  const staticPages = [
    { url: BASE_URL, lastModified: LAST_UPDATED, changeFrequency: "weekly" as const, priority: 1.0 },
    { url: `${BASE_URL}/pricing`, lastModified: LAST_UPDATED, changeFrequency: "monthly" as const, priority: 0.7 },
    { url: `${BASE_URL}/privacy`, lastModified: LAST_UPDATED, changeFrequency: "yearly" as const, priority: 0.3 },
  ];

  return [...staticPages, ...seoPages];
}
