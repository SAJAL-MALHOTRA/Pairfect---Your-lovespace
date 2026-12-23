import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { findCity } from "@/lib/city-catalog";

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileErr } = await supabase
      .from("users")
      .select("city")
      .eq("id", user.id)
      .maybeSingle();

    if (profileErr) throw profileErr;

    return NextResponse.json({ city: profile?.city || null });
  } catch (err) {
    console.error("GET /api/city error:", err);
    return NextResponse.json({ error: "Failed to fetch city" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const country = typeof body?.country === "string" ? body.country.trim() : "";
    const rawTz = typeof body?.timezone === "string" ? body.timezone.trim() : "";

    if (!name || !country || name.length > 100 || country.length > 100) {
      return NextResponse.json(
        { error: "Valid city name and country (up to 100 chars) are required" },
        { status: 400 }
      );
    }

    let finalTimezone = rawTz && rawTz.length <= 64 && isValidTimeZone(rawTz) ? rawTz : "Asia/Kolkata";
    const catalogEntry = findCity(name, country);
    if (catalogEntry) {
      finalTimezone = catalogEntry.timezone;
    }

    const cityData = { name, country, timezone: finalTimezone };

    const { error: updateErr } = await supabase
      .from("users")
      .update({ city: cityData })
      .eq("id", user.id);

    if (updateErr) throw updateErr;

    return NextResponse.json({ success: true, city: cityData });
  } catch (err) {
    console.error("POST /api/city error:", err);
    return NextResponse.json({ error: "Failed to save city" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error: updateErr } = await supabase
      .from("users")
      .update({ city: null })
      .eq("id", user.id);

    if (updateErr) throw updateErr;

    return NextResponse.json({ success: true, city: null });
  } catch (err) {
    console.error("DELETE /api/city error:", err);
    return NextResponse.json({ error: "Failed to clear city" }, { status: 500 });
  }
}
