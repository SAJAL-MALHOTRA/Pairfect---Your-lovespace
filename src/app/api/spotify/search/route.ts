import { NextResponse } from "next/server";

export interface UnifiedTrackResult {
  id: string;
  name: string;
  artist: string;
  albumArt: string;
  spotifyUrl: string;
}

let cachedSpotifyToken: { token: string; expiresAt: number } | null = null;

async function getSpotifyAccessToken(): Promise<string | null> {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (
    !clientId ||
    !clientSecret ||
    clientId === "your_spotify_client_id" ||
    clientSecret === "your_spotify_client_secret"
  ) {
    return null;
  }

  if (cachedSpotifyToken && cachedSpotifyToken.expiresAt > Date.now()) {
    return cachedSpotifyToken.token;
  }

  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });

    if (!res.ok) {
      console.error(`[Spotify Auth Failed] HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    if (data.access_token) {
      cachedSpotifyToken = {
        token: data.access_token,
        expiresAt: Date.now() + (data.expires_in - 60) * 1000,
      };
      return data.access_token;
    }
    return null;
  } catch (e) {
    console.error("[Spotify Auth Exception]:", e);
    return null;
  }
}

async function searchFallback(query: string): Promise<UnifiedTrackResult[]> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`
    );
    if (!res.ok) return [];
    const data = await res.json();

    return (data.results || []).map(
      (item: {
        trackId?: number;
        trackName?: string;
        collectionName?: string;
        artistName?: string;
        artworkUrl100?: string;
        artworkUrl60?: string;
      }) => {
        const trackName = item.trackName || item.collectionName || "Unknown Track";
        const artistName = item.artistName || "Unknown Artist";
        return {
          id: String(item.trackId || `${trackName}-${artistName}`),
          name: trackName,
          artist: artistName,
          albumArt: (item.artworkUrl100 || item.artworkUrl60 || "").replace(
            "100x100bb",
            "300x300bb"
          ),
          spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(`${trackName} ${artistName}`)}`,
        };
      }
    );
  } catch (e) {
    console.error("[Spotify Search Fallback] iTunes search error:", e);
    return [];
  }
}

const spotifyRateLimitMap = new Map<string, number[]>();
const SPOTIFY_WINDOW_MS = 60 * 1000;
const MAX_SPOTIFY_SEARCHES_PER_MINUTE = 30;

function isSpotifyRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (spotifyRateLimitMap.get(ip) || []).filter(
    (t) => now - t < SPOTIFY_WINDOW_MS
  );

  if (timestamps.length >= MAX_SPOTIFY_SEARCHES_PER_MINUTE) {
    spotifyRateLimitMap.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  spotifyRateLimitMap.set(ip, timestamps);

  if (spotifyRateLimitMap.size > 5000) {
    for (const [key, times] of spotifyRateLimitMap.entries()) {
      const valid = times.filter((t) => now - t < SPOTIFY_WINDOW_MS);
      if (valid.length === 0) {
        spotifyRateLimitMap.delete(key);
      } else {
        spotifyRateLimitMap.set(key, valid);
      }
    }
  }

  return false;
}

export async function GET(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";

    if (isSpotifyRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many track searches. Please pause a moment before searching again." },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.trim().slice(0, 120);

    if (!query) {
      return NextResponse.json({ success: true, tracks: [] });
    }

    const accessToken = await getSpotifyAccessToken();

    if (accessToken) {
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=8`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (res.ok) {
        const data = await res.json();
        const tracks: UnifiedTrackResult[] = (data.tracks?.items || []).map(
          (track: {
            id: string;
            name: string;
            artists?: Array<{ name: string }>;
            album?: { images?: Array<{ url: string }> };
          }) => ({
            id: track.id,
            name: track.name,
            artist: (track.artists || []).map((a) => a.name).join(", "),
            albumArt: track.album?.images?.[0]?.url || "",
            spotifyUrl: `https://open.spotify.com/track/${track.id}`,
          })
        );

        return NextResponse.json({ success: true, tracks, source: "spotify" });
      } else {
        console.error(`[Spotify API Search Failed] HTTP ${res.status}`);
      }
    }

    const fallbackTracks = await searchFallback(query);
    return NextResponse.json({
      success: true,
      tracks: fallbackTracks,
      source: "fallback",
    });
  } catch (err) {
    console.error("[Spotify Search API] Error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to search tracks", tracks: [] },
      { status: 500 }
    );
  }
}
