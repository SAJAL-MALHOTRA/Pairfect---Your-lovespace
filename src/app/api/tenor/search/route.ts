import { NextResponse } from "next/server";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";

export interface GifResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
}

const CURATED_GIFS: GifResult[] = [
  {
    id: "curated-hug-1",
    title: "Warm Hug",
    url: "https://media.giphy.com/media/od5H3PmEG5EVq/giphy.gif",
    previewUrl: "https://media.giphy.com/media/od5H3PmEG5EVq/200.gif",
  },
  {
    id: "curated-love-1",
    title: "Heart Eyes",
    url: "https://media.giphy.com/media/26BRv0ThflsDTqUXa/giphy.gif",
    previewUrl: "https://media.giphy.com/media/26BRv0ThflsDTqUXa/200.gif",
  },
  {
    id: "curated-popcorn-1",
    title: "Eating Popcorn",
    url: "https://media.giphy.com/media/gl0mkIZOW6Nwc/giphy.gif",
    previewUrl: "https://media.giphy.com/media/gl0mkIZOW6Nwc/200.gif",
  },
  {
    id: "curated-cheers-1",
    title: "Cheers & Toast",
    url: "https://media.giphy.com/media/BPJmthQ3YRwD6QqcVD/giphy.gif",
    previewUrl: "https://media.giphy.com/media/BPJmthQ3YRwD6QqcVD/200.gif",
  },
  {
    id: "curated-laugh-1",
    title: "Laughing Out Loud",
    url: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif",
    previewUrl: "https://media.giphy.com/media/10JhviFuU2gWD6/200.gif",
  },
  {
    id: "curated-kiss-1",
    title: "Blowing Kisses",
    url: "https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif",
    previewUrl: "https://media.giphy.com/media/MDJ9IbxxvDUQM/200.gif",
  },
  {
    id: "curated-cry-1",
    title: "Happy Tears",
    url: "https://media.giphy.com/media/L95W4wv8nnb9K/giphy.gif",
    previewUrl: "https://media.giphy.com/media/L95W4wv8nnb9K/200.gif",
  },
  {
    id: "curated-cat-cuddle",
    title: "Cute Cuddle",
    url: "https://media.giphy.com/media/3oriO0OEd9QIDdllqo/giphy.gif",
    previewUrl: "https://media.giphy.com/media/3oriO0OEd9QIDdllqo/200.gif",
  },
];

const tenorLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

export async function GET(request: Request) {
  try {
    if (tenorLimiter.isLimited(getClientIp(request))) {
      return NextResponse.json(
        { error: "Too many GIF searches. Please pause a moment.", results: CURATED_GIFS },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = ((searchParams.get("q") || "").trim() || "love cute").slice(0, 100);

    const tenorKey = process.env.TENOR_API_KEY;
    const giphyKey = process.env.GIPHY_API_KEY;

    if (tenorKey) {
      try {
        const tenorUrl = `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(
          query
        )}&key=${encodeURIComponent(tenorKey)}&client_key=pairfect&limit=16&contentfilter=medium`;
        const res = await fetch(tenorUrl, {
          cache: "no-store",
          signal: AbortSignal.timeout(5_000),
        });
        if (res.ok) {
          const json = await res.json();
          const results: GifResult[] = (json.results || [])
            .map(
              (r: {
                id: string;
                content_description?: string;
                media_formats?: {
                  gif?: { url?: string; dims?: number[] };
                  tinygif?: { url?: string };
                };
              }) => ({
                id: r.id,
                title: r.content_description || "GIF",
                url: r.media_formats?.gif?.url || r.media_formats?.tinygif?.url || "",
                previewUrl: r.media_formats?.tinygif?.url || r.media_formats?.gif?.url || "",
                width: r.media_formats?.gif?.dims?.[0] || 200,
                height: r.media_formats?.gif?.dims?.[1] || 150,
              })
            )
            .filter((g: GifResult) => Boolean(g.url));

          if (results.length > 0) {
            return NextResponse.json({ results });
          }
        }
      } catch (tenorErr) {
        console.warn("Tenor API search failed, falling back:", tenorErr);
      }
    }

    if (giphyKey) {
      try {
        const giphyUrl = `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(
          giphyKey
        )}&q=${encodeURIComponent(query)}&limit=16&rating=g`;
        const res = await fetch(giphyUrl, {
          cache: "no-store",
          signal: AbortSignal.timeout(5_000),
        });
        if (res.ok) {
          const json = await res.json();
          const results: GifResult[] = (json.data || [])
            .map(
              (item: {
                id: string;
                title?: string;
                images?: {
                  fixed_height?: { url?: string };
                  fixed_height_small?: { url?: string };
                  original?: { url?: string };
                };
              }) => ({
                id: item.id,
                title: item.title || "GIF",
                url: item.images?.fixed_height?.url || item.images?.original?.url || "",
                previewUrl:
                  item.images?.fixed_height_small?.url || item.images?.fixed_height?.url || "",
              })
            )
            .filter((g: GifResult) => Boolean(g.url));

          if (results.length > 0) {
            return NextResponse.json({ results });
          }
        }
      } catch (giphyErr) {
        console.warn("Giphy fallback search failed:", giphyErr);
      }
    }

    const filteredCurated = query
      ? CURATED_GIFS.filter((g) => g.title.toLowerCase().includes(query.toLowerCase()))
      : CURATED_GIFS;

    return NextResponse.json({
      results: filteredCurated.length > 0 ? filteredCurated : CURATED_GIFS,
    });
  } catch (err) {
    console.error("GET /api/tenor/search error:", err);
    return NextResponse.json({ results: CURATED_GIFS });
  }
}
