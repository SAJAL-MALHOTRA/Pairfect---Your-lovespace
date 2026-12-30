import LandingContent from "@/components/landing-content";
import { faqs } from "@/lib/landing-faq";
import { publicMetadata } from "@/lib/public-metadata";

export const metadata = publicMetadata(
  "/",
  "Pairfect — Online date nights and keepsakes for couples",
  "Take a photo strip together, watch YouTube in sync, or send a love letter or bouquet. Start in your browser, even from different cities.",
  "home",
);

const graph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Pairfect", url: "https://pairfect.site/",
      operatingSystem: "Web", applicationCategory: "SocialNetworkingApplication",
      description: metadata.description,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR", url: "https://pairfect.site/pricing" },
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map(({ q, a }) => ({
        "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

export default function LandingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />
      <LandingContent />
    </>
  );
}
