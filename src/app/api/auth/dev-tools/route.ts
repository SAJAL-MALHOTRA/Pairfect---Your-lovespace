import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isModeratorUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const enabled = isModeratorUser(user);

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
