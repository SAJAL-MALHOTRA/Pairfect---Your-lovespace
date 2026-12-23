import { NextResponse } from "next/server";
import { searchCities } from "@/lib/city-catalog";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";

const citySearchLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 40 });

export async function GET(request: Request) {
  try {
    if (citySearchLimiter.isLimited(getClientIp(request))) {
      return NextResponse.json(
        { error: "Too many city searches. Please pause a moment.", results: [] },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim().slice(0, 80);

    if (!query) {
      return NextResponse.json({ results: [] });
    }

    const localResults = searchCities(query);
    if (localResults.length >= 5) {
      return NextResponse.json({ results: localResults });
    }

    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          query
        )}&count=10&language=en&format=json`,
        { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5_000) }
      );

      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const rawResults = geoData.results || [];

        const externalResults = rawResults.map(
          (r: { name: string; country?: string; timezone?: string }) => ({
            name: r.name,
            country: r.country || "International",
            timezone: r.timezone || "Asia/Kolkata",
          })
        );

        const combined = [...localResults];
        const seen = new Set(
          localResults.map((c) => `${c.name.toLowerCase()}-${c.country.toLowerCase()}`)
        );

        for (const ext of externalResults) {
          const key = `${ext.name.toLowerCase()}-${ext.country.toLowerCase()}`;
          if (!seen.has(key)) {
            seen.add(key);
            combined.push(ext);
          }
        }

        return NextResponse.json({ results: combined.slice(0, 10) });
      }
    } catch (fetchErr) {
      console.warn("Open-Meteo geocoding search failed, returning local results:", fetchErr);
    }

    return NextResponse.json({ results: localResults });
  } catch (err) {
    console.error("GET /api/city/search error:", err);
    return NextResponse.json({ error: "Failed to search cities" }, { status: 500 });
  }
}
