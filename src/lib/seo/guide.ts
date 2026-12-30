import type { SEOPage } from "./types";

export const sources = {
  paired: { anchorText: "Paired’s FAQ", url: "https://www.paired.com/frequently-asked-questions" },
  sumone: { anchorText: "How SumOne works", url: "https://www.sumone.co/en/" },
  widgetable: { anchorText: "Widgetable’s features", url: "https://play.google.com/store/apps/details?id=com.widgetable.theme.android" },
  agape: { anchorText: "Agapé’s daily questions", url: "https://www.getdailyagape.com/" },
};

export const tools = {
  letter: { anchorText: "Make a love letter card", url: "/tools/love-letter" },
  solo: { anchorText: "Try the solo photo booth", url: "/tools/photo-booth" },
  flowers: { anchorText: "Make a virtual bouquet", url: "/tools/bouquet" },
  duo: { anchorText: "Open the duo booth", url: "/photo-booth?mode=duo" },
  cinema: { anchorText: "Open Cozy Cinema", url: "/cinema" },
  play: { anchorText: "Pick an activity", url: "/play" },
};

type Guide = Pick<SEOPage, "slug" | "playbook" | "h1" | "introduction" | "sections" | "faqs" | "callToAction" | "action" | "alternative"> & {
  title: string;
  description: string;
  keyword: string;
  links: [string, string][];
};

export function guide({ title, description, keyword, links, ...content }: Guide): SEOPage {
  return {
    ...content,
    schemaType: "Article",
    indexable: true,
    seo: {
      title,
      metaDescription: description,
      canonicalUrl: `https://pairfect.site/${content.slug}`,
      primaryKeyword: keyword,
      secondaryKeywords: [],
      searchIntent: content.playbook === "comparisons" ? "Commercial investigation" : "Activity guide",
      ogTitle: title,
      ogDescription: description,
    },
    internalLinks: links.map(([slug, anchorText]) => ({ url: `/${slug}`, anchorText })),
    relatedPages: links.map(([slug]) => slug),
  };
}
