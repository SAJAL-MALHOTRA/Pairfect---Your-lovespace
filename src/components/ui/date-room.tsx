"use client";

import Link from "./room-link";
import { useState } from "react";
import { StudioObject } from "@/components/ui/studio-object";
import styles from "./date-room.module.css";

const rooms = {
  camera: { href: "/photo-booth", title: "Photo Booth", detail: "One camera or two" },
  projector: { href: "/cinema", title: "Cozy Cinema", detail: "Watch in sync" },
};

export function DateRoom({ object }: { object: keyof typeof rooms }) {
  const { href, title, detail } = rooms[object];
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);

  return (
    <Link
      href={href}
      className={styles.room}
      data-object={object}
      onPointerEnter={event => setHover(event.pointerType !== "touch")}
      onPointerLeave={() => setHover(false)}
      onPointerCancel={() => setHover(false)}
      onFocus={event => setFocus(event.target.matches(":focus-visible"))}
      onBlur={() => setFocus(false)}
    >
      <div>
        <h3>{title}</h3>
        <p>{detail}</p>
      </div>
      <StudioObject key={hover || focus ? "motion" : "still"} name={object}
        animated={hover || focus} className={styles.prop} />
    </Link>
  );
}
