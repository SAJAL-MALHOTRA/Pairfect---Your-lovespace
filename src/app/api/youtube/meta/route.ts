import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const regExp =
    /(?:youtu\.be\/|(?:music\.|www\.|m\.)?youtube\.com\/(?:embed\/|v\/|live\/|shorts\/|watch\?v=|watch\?.+&v=))([a-zA-Z0-9_-]{11})/;
  const match = trimmed.match(regExp);
  return match ? match[1] : null;
}

function cleanTrackTitle(rawTitle: string, artist: string): string {
  let cleaned = rawTitle.trim();
  if (!cleaned) return "YouTube Track";

  if (artist) {
    const escapedArtist = artist.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const leadingArtistRe = new RegExp(`^${escapedArtist}\\s*[-–—|:]\\s*`, "i");
    cleaned = cleaned.replace(leadingArtistRe, "");
  }

  cleaned = cleaned
    .replace(
      /\s*[\(\[]\s*(?:official\s+(?:music\s+|lyric\s+|audio\s+)?(?:video|audio|visualizer)|lyric\s+video|lyrics|audio|4k\s*remaster(?:ed)?|hd\s*remaster(?:ed)?|remaster(?:ed)?(?:\s+\d{4})?|hd|hq|mv)\s*[\)\]]/gi,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim();

  return cleaned || rawTitle.trim();
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const inputUrl = searchParams.get("url") || searchParams.get("id");

  if (!inputUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  const videoId = extractYouTubeId(inputUrl);
  if (!videoId) {
    return NextResponse.json({ error: "Paste a valid YouTube or YouTube Music link." }, { status: 400 });
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await fetch(oembedUrl, {
      headers: { "User-Agent": "Pairfect-Mixtape/1.0" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5_000),
    });

    if (res.ok) {
      const data = await res.json();
      const artist = typeof data.author_name === "string" ? data.author_name.replace(/\s*-\s*Topic$/i, "").trim() : "";
      const rawTitle = typeof data.title === "string" && data.title.trim() ? data.title.trim() : "YouTube Track";
      const title = cleanTrackTitle(rawTitle, artist);
      const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;

      return NextResponse.json({
        success: true,
        title,
        artist,
        thumbnail,
        videoId,
        data: {
          videoId,
          title,
          artist,
          thumbnail,
          url: canonicalUrl,
        },
      });
    }
  } catch (e) {
    console.error("YouTube oEmbed fetch error:", e);
  }

  const fallback = {
    videoId,
    title: "YouTube Track",
    artist: "",
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  };

  return NextResponse.json({
    success: true,
    ...fallback,
    data: fallback,
  });
}
