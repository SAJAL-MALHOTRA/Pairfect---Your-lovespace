"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type StudioProp = "letter" | "camera" | "flowers" | "cassette" | "deck" | "radio" | "jar" | "projector";
type Network = EventTarget & { saveData?: boolean };

// For illustrations only. Hardware controls stay in their own interactive components.
export function StudioObject({ name, animated = false, size = 210, className = "" }: {
  name: StudioProp;
  animated?: boolean;
  size?: number;
  className?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const node = host.current;
    if (!node || !animated || name === "flowers" || !window.IntersectionObserver) return;
    const ua = navigator.userAgent;
    const webkit = /iP(ad|hone|od)|Macintosh.*Mobile|Version\/.*Safari/i.test(ua);
    if (webkit || !document.createElement("video").canPlayType('video/webm; codecs="vp9"')) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const network = (navigator as Navigator & { connection?: Network }).connection;
    let visible = false;
    function update() {
      const active = visible && !media.matches && !network?.saveData && !document.hidden;
      if (!active) setReady(false);
      setPlaying(active);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    media.addEventListener("change", update);
    network?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
      network?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [animated, name]);

  return (
    <span ref={host} aria-hidden="true" className={`relative block aspect-square shrink-0 ${className}`}>
      <Image src={`/keepsakes/${name}.webp`} width={size} height={size} alt="" unoptimized
        className={ready && playing ? "invisible" : "block"} />
      {playing && animated && name !== "flowers" && (
        <video key={name} className="absolute inset-0 size-full object-contain" autoPlay muted playsInline
          loop={name !== "letter"} onPlaying={() => setReady(true)} onEnded={() => { if (name === "letter") setReady(false); }} onError={() => setReady(false)}
          src={`/keepsakes/${name}.webm`} />
      )}
    </span>
  );
}
