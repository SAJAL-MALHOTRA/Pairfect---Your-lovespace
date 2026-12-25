"use client";

import React from "react";

/**
 * AmbientHearts (Heirloom Sanctuary Backdrop) —
 * Replaces decorative floating particles with a calm, stationary archival
 * cotton-paper texture and soft directional overhead studio vignette.
 */
export default function AmbientHearts() {
  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden select-none"
      style={{ zIndex: -1 }}
      aria-hidden="true"
    >
      <div
        className="absolute inset-0 opacity-[0.26] mix-blend-multiply"
        style={{
          backgroundImage: "url('/cotton-fibers.png')",
          backgroundSize: "320px 320px",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(255, 240, 245, 0.65) 0%, transparent 55%, rgba(232, 82, 125, 0.055) 100%)",
        }}
      />
    </div>
  );
}
