import type { InternalLink, SEOPage } from "@/lib/seo/types";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";

// The guides only use emphasis, paragraphs, line breaks and bullet lists.
// Rendering React nodes keeps article text escaped and lists outside paragraphs.
function inline(text: string) {
  return text.split(/(\[[^\]]+\]\(\/[a-z0-9/-]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\((\/[a-z0-9/-]+)\)$/);
    if (link) return <Link key={i} prefetch={false} href={link[2]} className="text-[var(--action)] underline underline-offset-4">{link[1]}</Link>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 1) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function Copy({ text }: { text: string }) {
  const blocks = text
    .replace(/^\* +/gm, "- ")
    .replace(/^(?!- )(.+)\n- /gm, "$1\n\n- ")
    .split(/\n\n+/);
  return (
    <div className="space-y-4 whitespace-pre-line text-pretty">
      {blocks.map((block, i) => {
        if (block.startsWith("### ")) {
          const [title, ...body] = block.slice(4).split("\n");
          return (
            <div key={i}>
              <h3 className="font-bold text-[var(--ink-dark)]">{inline(title)}</h3>
              {body.length > 0 && <p>{inline(body.join("\n"))}</p>}
            </div>
          );
        }
        if (!block.startsWith("- ")) return <p key={i}>{inline(block)}</p>;
        return (
          <ul key={i} className="list-disc pl-5 space-y-2 marker:text-[#B42F57]">
            {block.slice(2).split("\n- ").map((line, j) => <li key={j}>{inline(line)}</li>)}
          </ul>
        );
      })}
    </div>
  );
}

function TextLink({ link }: { link: InternalLink }) {
  const style = "inline-flex items-center gap-1.5 min-h-11 font-semibold text-[var(--action)] underline underline-offset-4 decoration-[#DA93AA] hover:decoration-current";
  if (link.url.startsWith("https://")) {
    return (
      <a className={style} href={link.url}>
        {link.anchorText} <ArrowUpRight aria-hidden className="size-4 shrink-0" />
      </a>
    );
  }
  return <Link prefetch={false} className={style} href={link.url}>{link.anchorText}</Link>;
}

function Action({ link }: { link: InternalLink }) {
  return (
    <Link prefetch={false} href={link.url} className="inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-bold bg-[var(--action)] hover:brightness-90 text-white rounded-xl">
      {link.anchorText} <ArrowRight aria-hidden className="size-4 shrink-0" />
    </Link>
  );
}

function structuredData({ h1, faqs, schemaType, seo, slug }: SEOPage) {
  const url = seo.canonicalUrl;
  const crumbs = [
    { name: "Pairfect", url: "https://pairfect.site/" },
    { name: h1, url },
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": schemaType,
        name: h1,
        description: seo.metaDescription,
        url,
        ...(schemaType === "Article" && {
          headline: h1,
          image: `https://pairfect.site/social/${slug}.jpg`,
          publisher: { "@type": "Organization", name: "Pairfect", url: "https://pairfect.site/" },
        }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((crumb, i) => ({
          "@type": "ListItem", position: i + 1, name: crumb.name, item: crumb.url,
        })),
      },
      ...(faqs.length ? [{
        "@type": "FAQPage",
        "@id": `${url}#questions`,
        mainEntity: faqs.map(({ question, answer }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer.replace(/\*/g, "") },
        })),
      }] : []),
    ],
  };
}

export default function SEOPageRenderer({ page }: { page: SEOPage }) {
  return (
    <article className="mx-auto max-w-[66ch] space-y-10 font-sans leading-[1.7] text-[var(--ink-mid)] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-[var(--action)] [&_strong]:text-[var(--ink-dark)] [&_h2]:text-[var(--ink-dark)] [&_h2]:font-bold [&_h2]:text-[1.45rem] [&_h2]:leading-tight [&_h2]:tracking-tight [&_h2]:text-balance">
      <header className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-[var(--ink-light)]">
          <Link href="/" className="inline-flex items-center min-h-11 hover:underline">Pairfect</Link>
          <ChevronRight aria-hidden className="size-3 shrink-0" />
          <span aria-current="page" className="truncate">{page.h1}</span>
        </nav>
        <h1 className="text-balance text-[2.125rem] md:text-5xl leading-[1.12] tracking-[-0.035em] font-extrabold text-[var(--ink-dark)]">
          {page.h1}
        </h1>
        <div className="text-lg leading-relaxed"><Copy text={page.introduction} /></div>
        {page.action && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Action link={page.action} />
            {page.alternative && <TextLink link={page.alternative} />}
          </div>
        )}
      </header>
      {page.sections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2>{section.heading}</h2>
          <Copy text={section.body} />
          {section.link && <TextLink link={section.link} />}
        </section>
      ))}
      {page.faqs.length > 0 && (
        <section id="questions" className="space-y-4">
          <h2>Frequently asked questions</h2>
          <div className="divide-y divide-[var(--border-mid)] border-y border-[var(--border-mid)]">
            {page.faqs.map((faq) => (
              <details key={faq.question} className="group">
                <summary className="cursor-pointer py-4 font-semibold text-[var(--ink-dark)] hover:text-[var(--action)] list-none flex items-center justify-between gap-3">
                  {faq.question}
                  <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180 motion-safe:transition-transform" />
                </summary>
                <div className="pb-5"><Copy text={faq.answer} /></div>
              </details>
            ))}
          </div>
        </section>
      )}
      <div className="space-y-4">
        <p className="text-lg text-pretty font-semibold text-[var(--ink-dark)]">{page.callToAction}</p>
        <Action link={page.action ?? { url: "/play", anchorText: "Explore Pairfect activities" }} />
      </div>
      {page.internalLinks.length > 0 && (
        <section className="space-y-3">
          <h2>More ideas for two</h2>
          <ul className="divide-y divide-[var(--border-mid)]">
            {page.internalLinks.map((link) => (
              <li key={link.url}>
                <Link href={link.url} prefetch={false} className="flex justify-between items-center gap-3 py-3 font-medium hover:text-[var(--action)]">
                  <span className="first-letter:uppercase">{link.anchorText}</span>
                  <ArrowRight aria-hidden className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData(page)).replace(/</g, "\\u003c"),
      }} />
    </article>
  );
}
