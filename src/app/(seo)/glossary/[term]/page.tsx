import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPageBySlug, getAllSlugs } from "@/lib/seo/registry";
import { guideMetadata } from "@/lib/seo/metadata";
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
  return page ? guideMetadata(page) : {};
}

export default async function GlossaryPage({ params }: PageProps) {
  const { term } = await params;
  const page = getPageBySlug(`glossary/${term}`);
  if (!page) notFound();

  return <SEOPageRenderer page={page} />;
}
