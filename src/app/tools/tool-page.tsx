import type { Metadata } from "next";
import Link from "next/link";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { ArrowRight } from "lucide-react";
import styles from "@/components/public-tools/studio.module.css";

const tools = {
  "photo-booth": {
    label: "Photo booth",
    heading: "Solo photo booth",
    title: "Free Online Photo Booth • Make a Photo Strip",
    description: "Take three photos with your camera or choose them from your phone. Pick a frame and download your free photo strip without signing in.",
    intro: "Make a strip with three photos and a frame you love.",
    cta: "Take photos together live",
    href: "/photo-booth?mode=duo",
    question: "Can we take photos together from different cities?",
    answer: "Yes. Open Duo Booth and share a room code with your partner. Here in Solo Booth, you can also choose three photos you already have and turn them into one strip.",
  },
  bouquet: {
    label: "Bouquet",
    heading: "Virtual bouquet maker",
    title: "Free Virtual Bouquet Maker • Send Digital Flowers",
    description: "Pick digital flowers, write a gift note and download a virtual bouquet as a PNG to send in your favorite chat. Free, with no login or app required.",
    intro: "Pick their favorite flowers and tuck in a little note.",
    cta: "Send a bouquet they can unwrap on Pairfect",
    href: "/signup",
    question: "How do I send a virtual bouquet?",
    answer: "Choose your flowers and add a personal message. Download the bouquet and attach it to a chat, or use Share on supported devices. Your partner can open the image without an account.",
  },
  "love-letter": {
    label: "Love letter",
    heading: "Love letter card maker",
    title: "Free Digital Love Letter Maker • Share a Love Note",
    description: "Write a digital love letter on illustrated stationery. Choose the paper and download a shareable PNG card with a rose wax seal. Free, no login required.",
    intro: "Choose the paper. Write the thing you keep meaning to say.",
    cta: "Schedule a sealed letter on Pairfect",
    href: "/signup",
    question: "What should I write in a love letter?",
    answer: "Try starting with a moment only the two of you remember. Add one detail you still picture, how it made you feel and something you want to do together next.",
  },
} as const;
type Tool = keyof typeof tools;
const site = "https://pairfect.site";

export function toolMetadata(slug: Tool): Metadata {
  const { title, description, heading } = tools[slug];
  const url = `${site}/tools/${slug}`;
  const image = `${site}/social/${slug}.jpg`;
  return {
    title, description, alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "Pairfect", title, description, url,
      images: [{ url: image, width: 1200, height: 630, alt: heading }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export function ToolPage({ slug, children }: { slug: Tool; children: React.ReactNode }) {
  const tool = tools[slug];
  const url = `${site}/tools/${slug}`;
  const questions = [
    { question: tool.question, answer: tool.answer },
    {
      question: "Does Pairfect save what I make here?",
      answer: "This tool works in your browser. Your creation stays on this device unless you share it. Download it before leaving the page. Creating an account won’t transfer this draft.",
    },
  ];
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Pairfect", item: site },
          { "@type": "ListItem", position: 2, name: tool.heading, item: url },
        ],
      },
      {
        "@type": "WebApplication", name: tool.heading, url,
        applicationCategory: "MultimediaApplication", operatingSystem: "Any",
        description: tool.description, isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
      {
        "@type": "FAQPage",
        mainEntity: questions.map(({ question, answer }) => ({
          "@type": "Question", name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <header className={styles.header}>
        <Link href="/" prefetch={false} className={styles.brand} aria-label="Pairfect home"><PairfectLogo size="sm" /></Link>
        <nav aria-label="Other free tools" className={styles.otherTools}>
          {Object.entries(tools).map(([key, item]) => key !== slug && (
            <Link prefetch={false} href={`/tools/${key}`} key={key}>{item.label}</Link>
          ))}
        </nav>
        <nav aria-label="Account">
          <Link href="/login" prefetch={false}>Sign in</Link>
          <Link href="/signup" prefetch={false} className={styles.join}>Join free</Link>
        </nav>
      </header>
      <main id="main-content">
        <div className={styles.studio}>
          <div className={styles.title}>
            <h1>{tool.heading}</h1>
            <p>{tool.intro}</p>
          </div>
          {children}
          <div className={styles.next}>
            <p>Free, no login. Download before leaving this page.</p>
            <Link prefetch={false} href={tool.href}>{tool.cta} <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </div>
        <section className={styles.help} aria-label="Frequently asked questions">
          {questions.map(({ question, answer }) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </main>
    </div>
  );
}
