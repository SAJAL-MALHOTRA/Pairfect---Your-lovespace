import type { Metadata } from "next";
import type { SEOPage } from "./types";

export function guideMetadata(page: SEOPage): Metadata {
  const { seo, indexable } = page;
  const image = {
    url: `/social/${page.slug}.jpg`,
    width: 1200,
    height: 630,
    alt: seo.ogTitle,
  };
  return {
    title: seo.title.replace(/ \| Pairfect(?: Glossary)?$/, ""),
    description: seo.metaDescription,
    alternates: { canonical: seo.canonicalUrl },
    openGraph: {
      title: seo.ogTitle,
      description: seo.ogDescription,
      url: seo.canonicalUrl,
      siteName: "Pairfect",
      type: "article",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.ogTitle,
      description: seo.ogDescription,
      images: [image],
    },
    robots: { index: indexable, follow: true },
  };
}
