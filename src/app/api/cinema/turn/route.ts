import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

const cinemaTurnLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});

const FALLBACK_STUN_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

/**
 * Returns ephemeral ICE/TURN credentials for Pairfect Cozy Cinema voice/face-cam.
 * Only called on-demand when a user explicitly enables Voice or Face-Cam.
 */
export async function GET() {
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  // Unauthenticated guests in preview rooms still get public STUN without consuming TURN quota
  if (!userId) {
    return NextResponse.json(
      {
        iceServers: FALLBACK_STUN_SERVERS,
        provider: "stun_fallback",
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  if (cinemaTurnLimiter.isLimited(`cinema-turn:${userId}`)) {
    return NextResponse.json(
      { error: "Too many TURN credential requests. Please try again shortly." },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const meteredDomain = process.env.METERED_DOMAIN?.trim();
  const meteredApiKey = process.env.METERED_SECRET_KEY?.trim();

  if (meteredDomain && meteredApiKey) {
    try {
      const response = await fetch(
        `https://${meteredDomain}/api/v1/turn/credentials?apiKey=${meteredApiKey}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(5_000),
        }
      );

      if (response.ok) {
        const iceServers = await response.json();
        if (Array.isArray(iceServers) && iceServers.length > 0) {
          return NextResponse.json(
            {
              iceServers,
              provider: "metered",
            },
            { headers: NO_STORE_HEADERS }
          );
        }
      }
    } catch {
      // Fall back cleanly to public STUN
    }
  }

  return NextResponse.json(
    {
      iceServers: FALLBACK_STUN_SERVERS,
      provider: "stun_fallback",
    },
    { headers: NO_STORE_HEADERS }
  );
}
