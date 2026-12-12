import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format user/partner names in clean Title Case (preserving existing capitalization inside mixed words). */
export function formatDisplayName(name?: string | null, fallback = "Partner"): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return fallback;
  return cleaned
    .split(/\s+/)
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ""))
    .join(" ");
}
