import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function isModeratorEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.MODERATOR_EMAILS || "";
  const allowed = raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const appRole =
      typeof user?.app_metadata?.role === "string"
        ? user.app_metadata.role.toLowerCase()
        : "";
    const enabled =
      Boolean(user) &&
      (appRole === "moderator" ||
        appRole === "admin" ||
        isModeratorEmail(user?.email));

    return NextResponse.json(
      { enabled },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { enabled: false },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }
}
