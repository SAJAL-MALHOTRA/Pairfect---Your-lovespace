import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPageBySlug, getAllSlugs } from "@/lib/seo/registry";
import SEOPageRenderer from "@/components/seo/page-renderer";

interface PageProps {
  params: Promise<{ term: string }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  const glossarySlugs = getAllSlugs()
    .filter((s) => s.startsWith("glossary/"))
    .map((s) => s.replace("glossary/", ""));
  return glossarySlugs.map((term) => ({ term }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { term } = await params;
  const page = getPageBySlug(`glossary/${term}`);
  if (!page) return {};

  return {
    title: page.seo.title,
    description: page.seo.metaDescription,
    alternates: { canonical: page.seo.canonicalUrl },
    openGraph: {
      title: page.seo.ogTitle,
      description: page.seo.ogDescription,
      url: page.seo.canonicalUrl,
      siteName: "Pairfect",
      type: "article",
      images: [{ url: "/og-image.jpg?v=1", width: 1200, height: 630, alt: page.seo.ogTitle }],
    },
    robots: page.indexable
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

export default async function GlossaryPage({ params }: PageProps) {
  const { term } = await params;
  const page = getPageBySlug(`glossary/${term}`);
  if (!page) notFound();

  return <SEOPageRenderer page={page} />;
}
