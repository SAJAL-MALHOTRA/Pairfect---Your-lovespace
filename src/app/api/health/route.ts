import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const timestamp = new Date().toISOString();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (!supabaseUrl || !anonKey || (isProd && !serviceKey)) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "pairfect-api",
        auth: supabaseUrl && anonKey ? "configured" : "misconfigured",
        database: serviceKey ? "configured" : "misconfigured",
        timestamp,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const authProbe = fetch(`${supabaseUrl}/auth/v1/health`, {
    headers: { apikey: anonKey },
    cache: "no-store",
    signal: AbortSignal.timeout(3_000),
  });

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

  const [authResult, dbResult] = await Promise.allSettled([
    authProbe,
    dbProbe ?? Promise.resolve(null),
  ]);

  const authOk = authResult.status === "fulfilled" && authResult.value.ok;
  const dbOk = !dbProbe
    ? null
    : dbResult.status === "fulfilled" && Boolean(dbResult.value?.ok);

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
}
