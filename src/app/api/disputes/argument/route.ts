import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encrypt } from "@/lib/encryption";
import { isValidUuid } from "@/lib/server/auth";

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
    const disputeId = body?.disputeId;
    const argumentText =
      typeof body?.argumentText === "string" ? body.argumentText.trim() : "";

    if (!isValidUuid(disputeId) || !argumentText) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (argumentText.length > 2000) {
      return NextResponse.json(
        { error: "Argument must be 2000 characters or fewer" },
        { status: 400 }
      );
    }

    const encryptedText = encrypt(argumentText, { force: true });

    const { data, error: insertErr } = await supabase
      .from("dispute_arguments")
      .insert({
        dispute_id: disputeId,
        user_id: user.id,
        argument_text: encryptedText,
      })
      .select()
      .single();

    if (insertErr) throw insertErr;

    return NextResponse.json(data);
  } catch (err) {
    console.error("Submit argument error:", err);
    return NextResponse.json(
      { error: "Failed to submit argument" },
      { status: 500 }
    );
  }
}
