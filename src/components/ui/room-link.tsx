"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { showPress } from "./press-feedback";
import styles from "./room-link.module.css";

function Opening() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className={styles.pending}>
      <span className="sr-only">Opening…</span>
    </span>
  ) : null;
}

// Native link activation keeps long press, scroll cancellation and new tabs intact.
export default function RoomLink({ className = "", children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link className={`${styles.link} ${className}`} onPointerDownCapture={showPress} {...props}>
      {children}
      <Opening />
    </Link>
  );
}
