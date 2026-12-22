"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import type { CSSProperties, PointerEvent } from "react";
import { paperTints, tintNames } from "@/lib/gratitude-paper";
import { paperSpring } from "./ritual-motion";
import { MAX_JAR_PARCELS, parcelLayout } from "./jar-layout";
import styles from "./rituals.module.css";

export function EnvelopePreview({ monogram, reducedMotion, variant = "classic", compact = false }: {
  monogram?: string;
  reducedMotion: boolean;
  variant?: string;
  compact?: boolean;
}) {
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);
  const rotateX = useSpring(targetX, paperSpring);
  const rotateY = useSpring(targetY, paperSpring);

  function aim(event: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    targetX.set((.5 - (event.clientY - bounds.top) / bounds.height) * 9);
    targetY.set(((event.clientX - bounds.left) / bounds.width - .5) * 11);
  }

  function level() {
    targetX.set(0);
    targetY.set(0);
  }

  return (
    <div aria-hidden="true" className={`${styles.envelopePreview} ${compact ? styles.envelopePreviewCompact : ""}`}
      data-envelope={variant} onPointerMove={aim} onPointerLeave={level}>
      <motion.div
        className={styles.previewEnvelopePlane}
        initial={!compact && !reducedMotion ? { opacity: 0, y: 12, scale: 0.97 } : false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{
          rotateX: reducedMotion ? 0 : rotateX,
          rotateY: reducedMotion ? 0 : rotateY,
        }}
      >
        <div className={styles.envelopeBack} />
        <div className={styles.envelopePocket}><div className={styles.pocket} /></div>
        <div className={styles.envelopeHinge} style={{ zIndex: 4 }}>
          <div className={styles.flap}><div className={styles.flapFront} /></div>
        </div>
        <div className={styles.envelopeFront}>
          <span className={styles.envelopeBotanical} />
          <div className={styles.previewWax}>
            {monogram ? <span>{monogram}</span> : (
              <svg viewBox="0 0 64 64">
                <path className={styles.waxStamp} d="M32 43 C29 40 19 34 19 27.5 C19 20 28 19 32 25 C36 19 45 20 45 27.5 C45 34 35 40 32 43Z" />
              </svg>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function JarAdornment() {
  return <div className={styles.jarAdornment} aria-hidden="true"><span className={styles.jarSprig} /></div>;
}

export function GratitudeJarPreview({ count = 0 }: { count?: number }) {
  const total = Math.max(0, Math.floor(count));
  const visible = Math.min(MAX_JAR_PARCELS, total);
  return (
    <div className={styles.jarPreview} aria-hidden="true">
      <div className={styles.jarView}>
        <div className={styles.jarShell}>
          <div className={styles.jarBody} />
          <div className={styles.jarPile}>
            {Array.from({ length: visible }, (_, index) => {
              const tint = paperTints[tintNames[index % tintNames.length]];
              const position = parcelLayout((total - visible + index) % MAX_JAR_PARCELS);
              return <span key={index} className={styles.jarParcel} style={{
                "--slip": tint.color,
                "--slip-edge": tint.edge,
                left: `${position.left}%`,
                bottom: position.bottom,
                transform: `rotate(${position.angle}deg)`,
              } as CSSProperties} />;
            })}
          </div>
        </div>
        <div className={styles.jarGlass}>
          <div className={styles.jarFront} />
          <div className={styles.jarRim} />
          <JarAdornment />
          <div className={styles.jarCork} />
        </div>
      </div>
    </div>
  );
}
