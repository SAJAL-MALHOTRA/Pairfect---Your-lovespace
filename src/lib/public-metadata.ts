import type { Metadata } from "next";

// Shared URLs can contain a private payload. Never interpolate query parameters,
// recipient details or a user's content into previews or canonical URLs.
export function publicMetadata(
  route: string,
  title: string,
  description: string,
  imageName: string,
  index = true,
): Metadata {
  const url = new URL(route, "https://pairfect.site").href;
  const image = { url: `/social/${imageName}.jpg`, width: 1200, height: 630, alt: title };
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index, follow: true },
    openGraph: { type: "website", siteName: "Pairfect", title, description, url, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
