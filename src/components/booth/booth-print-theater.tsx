"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./booth-print-theater.module.css";

interface BoothPrintTheaterProps {
  imageUrl: string;
  children: ReactNode;
}

export function BoothPrintTheater({ imageUrl, children }: BoothPrintTheaterProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const didReveal = useRef(false);
  const focusResultOnReveal = useRef(false);
  const scene = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);

  const imageStatus: "loading" | "ready" | "failed" =
    loadedUrl === imageUrl ? "ready" : failedUrl === imageUrl ? "failed" : "loading";

  const reveal = useCallback(() => {
    if (didReveal.current) return;
    didReveal.current = true;
    setRevealed(true);
  }, []);

  const attachPreviewImg = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && img.complete && img.naturalWidth > 0) {
        setLoadedUrl(imageUrl);
      }
    },
    [imageUrl]
  );

  useEffect(() => {
    if (imageStatus !== "ready" || revealed) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleMotionChange = () => {
      if (motion.matches) reveal();
    };

    motion.addEventListener("change", handleMotionChange);
    // animationend normally finishes the reveal. The timer covers an interrupted animation.
    const timer = window.setTimeout(reveal, motion.matches ? 0 : 2600);

    return () => {
      motion.removeEventListener("change", handleMotionChange);
      window.clearTimeout(timer);
    };
  }, [imageStatus, reveal, revealed]);

  useEffect(() => {
    scene.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!revealed) return;
    if (focusResultOnReveal.current || document.activeElement === scene.current) {
      result.current?.focus({ preventScroll: !focusResultOnReveal.current });
    }
  }, [revealed]);

  return (
    <section className={styles.theater} aria-label="Photobooth print">
      <div
        ref={scene}
        tabIndex={-1}
        role="group"
        aria-label="Photostrip dispenser"
        className={styles.scene}
        data-printing={imageStatus === "ready" && !revealed}
        data-preview={imageStatus}
        data-revealed={revealed}
      >
        <div className={styles.tray}>
          <p className={styles.status} role="status">
            <span aria-hidden="true" />
            {imageStatus === "failed"
              ? "Preview unavailable"
              : revealed
                ? "Print ready"
                : "Printing your strip"}
          </p>
          <div className={styles.printer} aria-hidden="true">
            <div className={styles.slot} />
          </div>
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
              ref={attachPreviewImg}
              src={imageUrl}
              alt="Your finished photostrip"
              width={900}
              height={2160}
              draggable={false}
              onLoad={() => setLoadedUrl(imageUrl)}
              onError={() => {
                setFailedUrl(imageUrl);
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
      <div
        ref={result}
        className={styles.result}
        role="region"
        aria-label="Photobooth result"
        tabIndex={-1}
        inert={!revealed}
        aria-hidden={!revealed}
      >
        {children}
      </div>
    </section>
  );
}
