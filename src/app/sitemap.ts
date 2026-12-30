import type { MetadataRoute } from "next";
import { getAllPages } from "@/lib/seo/registry";

export default function sitemap(): MetadataRoute.Sitemap {
  // Only include canonical destinations. Login, invitations and shared payloads
  // are intentionally absent. Omit lastModified until actual edit dates exist.
  const paths = [
    "/", "/pricing", "/privacy",
    "/tools/photo-booth", "/tools/bouquet", "/tools/love-letter",
    ...getAllPages().filter(page => page.indexable).map(page => "/" + page.slug),
  ];
  return paths.map(path => ({ url: new URL(path, "https://pairfect.site").href }));
}
