import { NextResponse } from "next/server";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";

const GIPHY_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const giphyResolveLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });

export async function GET(request: Request) {
  try {
    if (giphyResolveLimiter.isLimited(getClientIp(request))) {
      return NextResponse.json(
        { error: "Too many sticker lookups. Please pause a moment." },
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
    const id = searchParams.get("id")?.trim();
    if (!id || !GIPHY_ID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Valid sticker ID is required" },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://api.giphy.com/v1/gifs/${encodeURIComponent(id)}?api_key=${encodeURIComponent(apiKey)}`,
      { cache: "no-store", signal: AbortSignal.timeout(5_000) }
    );
    const data = await res.json().catch(() => null);

    if (!res.ok || data?.meta?.status !== 200) {
      return NextResponse.json(
        { error: "Failed to resolve sticker" },
        { status: res.ok ? 502 : res.status }
      );
    }

    return NextResponse.json({
      url: data?.data?.images?.fixed_height?.url || null,
    });
  } catch (err) {
    console.error("GIPHY resolve error:", err);
    return NextResponse.json(
      { error: "Failed to resolve sticker" },
      { status: 500 }
    );
  }
}
