"use client";

import dynamic from "next/dynamic";

const AgentationToolbar =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("agentation").then((mod) => mod.Agentation), {
        ssr: false,
      })
    : null;

/**
 * Renders the visual feedback toolbar strictly in local development.
 * Zero runtime bundle, zero API calls, and zero localhost pings in production.
 */
export function DevAgentation() {
  if (!AgentationToolbar) return null;
  return <AgentationToolbar endpoint="http://localhost:4747" appName="Pairfect" />;
}
