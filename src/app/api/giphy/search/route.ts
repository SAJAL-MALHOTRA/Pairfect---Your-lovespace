import { NextResponse } from "next/server";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";

const giphySearchLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });

export async function GET(request: Request) {
  try {
    if (giphySearchLimiter.isLimited(getClientIp(request))) {
      return NextResponse.json(
        { error: "Too many sticker searches. Please pause a moment." },
        { status: 429 }
      );
    }

    const apiKey = process.env.GIPHY_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Sticker service is not configured" },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q")?.trim() || "cat happy").slice(0, 100);
    const url = `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(
      apiKey
    )}&q=${encodeURIComponent(query)}&limit=20&rating=g`;

    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const data = await res.json().catch(() => null);

    if (!res.ok || data?.meta?.status !== 200) {
      return NextResponse.json(
        { error: "Failed to load stickers" },
        { status: res.ok ? 502 : res.status }
      );
    }

    return NextResponse.json({ data: data.data || [] });
  } catch (err) {
    console.error("GIPHY search error:", err);
    return NextResponse.json(
      { error: "Failed to load stickers" },
      { status: 500 }
    );
  }
}
