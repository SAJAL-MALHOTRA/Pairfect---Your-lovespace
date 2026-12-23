import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/encryption";
import { isValidUuid } from "@/lib/server/auth";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const pairId = searchParams.get("pairId");
    const disputeId = searchParams.get("disputeId");

    // CASE 1: Fetch Specific Dispute Details (with blind-argument protection!)
    if (disputeId) {
      if (!isValidUuid(disputeId)) {
        return NextResponse.json({ error: "Invalid dispute ID" }, { status: 400 });
      }

      const { data: dispute, error: dispErr } = await supabase
        .from("vibe_disputes")
        .select("*")
        .eq("id", disputeId)
        .maybeSingle();

      if (dispErr || !dispute) {
        return NextResponse.json({ error: "Dispute not found" }, { status: 404 });
      }

      const { data: args, error: argsErr } = await supabase
        .from("dispute_arguments")
        .select("*")
        .eq("dispute_id", disputeId);

      if (argsErr) throw argsErr;

      const allArgs = (args || []) as Array<{
        id: string;
        dispute_id: string;
        user_id: string;
        argument_text: string;
        created_at?: string;
      }>;

      const callerHasSubmitted = allArgs.some((a) => a.user_id === user.id);
      const bothSubmitted = allArgs.length >= 2;
      const canRevealPartnerArg =
        dispute.status === "judged" || (callerHasSubmitted && bothSubmitted);

      const decryptedArgs = allArgs.map((arg) => {
        const isOwn = arg.user_id === user.id;
        if (!isOwn && !canRevealPartnerArg) {
          return {
            ...arg,
            argument_text: "",
            sealed: true,
          };
        }
        return {
          ...arg,
          argument_text: decrypt(arg.argument_text),
          sealed: false,
        };
      });

      let decryptedVerdict = null;
      if (dispute.status === "judged") {
        const { data: verd, error: verdErr } = await supabase
          .from("dispute_verdicts")
          .select("*")
          .eq("dispute_id", disputeId)
          .maybeSingle();

        if (verdErr) throw verdErr;
        if (verd) {
          decryptedVerdict = {
            ...verd,
            verdict_text: decrypt(verd.verdict_text),
          };
        }
      }

      return NextResponse.json(
        {
          dispute,
          arguments: decryptedArgs,
          verdict: decryptedVerdict,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // CASE 2: Fetch Disputes List
    if (pairId) {
      if (!isValidUuid(pairId)) {
        return NextResponse.json({ error: "Invalid pair ID" }, { status: 400 });
      }

      const { data: disputes, error: selectErr } = await supabase
        .from("vibe_disputes")
        .select(
          `
          *,
          dispute_verdicts (
            id,
            winner_user_id,
            verdict_text,
            playful_sentence
          )
        `
        )
        .eq("pair_id", pairId)
        .order("created_at", { ascending: false });

      if (selectErr) throw selectErr;

      const decryptedDisputes = (disputes || []).map(
        (disp: {
          dispute_verdicts?: Array<{ verdict_text: string; [k: string]: unknown }>;
          [k: string]: unknown;
        }) => {
          if (disp.dispute_verdicts && disp.dispute_verdicts.length > 0) {
            disp.dispute_verdicts = disp.dispute_verdicts.map((v) => ({
              ...v,
              verdict_text: decrypt(v.verdict_text),
            }));
          }
          return disp;
        }
      );

      return NextResponse.json(decryptedDisputes, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    return NextResponse.json({ error: "Missing pairId or disputeId" }, { status: 400 });
  } catch (err) {
    console.error("GET disputes error:", err);
    return NextResponse.json({ error: "Failed to load disputes" }, { status: 500 });
  }
}
