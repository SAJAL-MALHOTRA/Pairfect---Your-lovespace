"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import LensBoothView from "@/components/booth/lens-booth-view";
import { Loader2 } from "lucide-react";
import { normalizeBoothCode } from "@/lib/booth/invite-code";

function PhotoBoothContent() {
  const searchParams = useSearchParams();
  const [invite, setInvite] = useState<{ code: string | null } | null>(null);
  useEffect(() => {
    const readInvite = () => {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      setInvite({ code: normalizeBoothCode(fragment.get("booth")) });
    };
    readInvite();
    window.addEventListener("hashchange", readInvite);
    return () => window.removeEventListener("hashchange", readInvite);
  }, []);
  const requestedMode = searchParams.get("mode");
  const mode = requestedMode === "solo" || requestedMode === "duo" ? requestedMode : null;

  if (!invite) return null;
  return <LensBoothView key={invite.code ?? "lobby"} initialSessionId={invite.code} initialMode={mode} />;
}

export default function PhotoBoothPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] booth-grid-canvas paper-grain">
          <Loader2 className="w-8 h-8 animate-spin text-zinc-400" />
        </div>
      }
    >
      <PhotoBoothContent />
    </Suspense>
  );
}
