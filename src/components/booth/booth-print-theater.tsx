"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./booth-print-theater.module.css";

interface BoothPrintTheaterProps {
  imageUrl: string;
  children: ReactNode;
}

export function BoothPrintTheater({ imageUrl, children }: BoothPrintTheaterProps) {
  const [imageStatus, setImageStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [revealed, setRevealed] = useState(false);
  const didReveal = useRef(false);
  const focusResultOnReveal = useRef(false);
  const result = useRef<HTMLDivElement>(null);
  const reveal = useCallback(() => {
    if (didReveal.current) return;
    didReveal.current = true;
    setRevealed(true);
  }, []);

  useEffect(() => {
    if (imageStatus !== "ready" || revealed) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleMotionChange = () => {
      if (motion.matches) reveal();
    };

    motion.addEventListener("change", handleMotionChange);
    // animationend normally finishes the reveal. The timer covers an interrupted animation.
    const timer = window.setTimeout(reveal, motion.matches ? 0 : 4200);

    return () => {
      motion.removeEventListener("change", handleMotionChange);
      window.clearTimeout(timer);
    };
  }, [imageStatus, reveal, revealed]);

  useEffect(() => {
    if (revealed && focusResultOnReveal.current) result.current?.focus({ preventScroll: true });
  }, [revealed]);

  return (
    <section className={styles.theater} aria-label="Photobooth print">
      <p className={styles.visuallyHidden} role="status">
        {imageStatus === "failed"
          ? "The print preview could not load."
          : revealed
            ? "Your photostrip is ready."
            : "Printing your photostrip."}
      </p>
      <div
        className={styles.scene}
        data-printing={imageStatus === "ready" && !revealed}
        data-preview={imageStatus}
        data-revealed={revealed}
      >
        <div className={styles.counter} aria-hidden="true" />
        <div className={styles.printer} aria-hidden="true">
          <div className={styles.backplate} />
          <div className={styles.innerPanel}>
            <div className={styles.viewfinder} />
            <div className={styles.lens} />
            <div className={styles.indicator} />
          </div>
          <div className={styles.slot} />
        </div>
        <div className={styles.paperAnchor} aria-hidden={!revealed}>
          <div
            className={styles.paper}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) reveal();
            }}
          >
            {/* The image is the finished local export from the booth's canvas. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Your finished photostrip"
              width={900}
              height={2450}
              draggable={false}
              onLoad={() => setImageStatus("ready")}
              onError={() => {
                setImageStatus("failed");
                reveal();
              }}
            />
          </div>
        </div>
        {!revealed && (
          <button
            type="button"
            className={styles.skip}
            onClick={() => {
              focusResultOnReveal.current = true;
              reveal();
            }}
          >
            Skip print animation
          </button>
        )}
      </div>
      {revealed && (
        <div ref={result} className={styles.result} role="region" aria-label="Photobooth result" tabIndex={-1}>
          {imageStatus === "failed" && <p className={styles.previewError}>The print preview could not load.</p>}
          {children}
        </div>
      )}
    </section>
  );
}
