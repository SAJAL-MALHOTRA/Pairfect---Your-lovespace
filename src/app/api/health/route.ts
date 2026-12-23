import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const timestamp = new Date().toISOString();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json(
      { status: "degraded", service: "pairfect-api", timestamp },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const authProbe = fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: anonKey },
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });

    // When service role is available, run a zero-row HEAD ping against PostgREST + Postgres
    const dbProbe = serviceKey
      ? fetch(`${supabaseUrl}/rest/v1/pairs?select=id&limit=1`, {
          method: "HEAD",
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(3_000),
        })
      : null;

    const [authRes, dbRes] = await Promise.all([authProbe, dbProbe]);
    const authOk = authRes.ok;
    const dbOk = dbRes ? dbRes.ok : null;

    if (!authOk || dbOk === false) {
      return NextResponse.json(
        {
          status: "degraded",
          service: "pairfect-api",
          auth: authOk ? "reachable" : "unreachable",
          ...(dbOk !== null ? { database: dbOk ? "connected" : "unreachable" } : {}),
          timestamp,
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        status: "healthy",
        service: "pairfect-api",
        auth: "reachable",
        ...(dbOk === true ? { database: "connected" } : {}),
        timestamp,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[GET /api/health] Upstream health check failed:", err);
    return NextResponse.json(
      { status: "unhealthy", service: "pairfect-api", timestamp },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
