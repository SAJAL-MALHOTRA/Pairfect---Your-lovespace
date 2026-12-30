"use client";

import { faqs } from "@/lib/landing-faq";
import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MoonDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  PlusDuoStrokeIcon,
  SunDuoStrokeIcon,
} from "@pikaicons/core-free";
import { CuteCursor } from "./landing/cute-cursor";
import dynamic from "next/dynamic";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { StudioObject } from "@/components/ui/studio-object";

const ActivitiesCarousel = dynamic(() => import("./landing/activity-sections").then(m => m.ActivitiesCarousel), { ssr: false });
const Clothesline = dynamic(() => import("./landing/activity-sections").then(m => m.FreshOutOfTheBoothClothesline), { ssr: false });

function DeferredSection({ id, children }: { id?: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (!window.IntersectionObserver) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "100px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div id={id} ref={root} className={id ? "min-h-[1170px] sm:min-h-[1097px] scroll-mt-20" : "min-h-[680px]"}>
      {visible ? children : id && (
        <div className="mx-auto max-w-6xl px-5 pt-20">
          <Link href="/play" prefetch={false} className="text-[var(--action)] underline">Explore all activities</Link>
        </div>
      )}
    </div>
  );
}

/* Audio Sound Effects Engine (lazy singleton prevents AudioContext exhaustion) */
let sharedAudioCtx: AudioContext | null = null;

function playTactileSound(
  type: "tap" | "paper" | "click" | "pop" | "shutter" | "spin" | "chime" = "tap",
  enabled: boolean = true
) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "shutter") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "tap" || type === "click") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (type === "pop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.1);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === "paper") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "spin") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === "chime") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.2);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // Ignore audio restrictions
  }
}

function KeepsakeBeans({ initial }: { initial: "wave" | "hug" }) {
  const [pose, setPose] = useState(initial);
  return (
    <button
      type="button"
      aria-label={pose === "wave" ? "Give the Pairfect beans a hug" : "Make the Pairfect beans wave"}
      onClick={() => setPose(pose === "wave" ? "hug" : "wave")}
      className="shrink-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-rose-700 motion-safe:active:scale-95"
    >
      <Image src={`/keepsakes/${pose}.webp`} alt="" width={104} height={104} unoptimized
        loading={initial === "wave" ? "eager" : "lazy"} className="object-contain -my-4" />
    </button>
  );
}

function HeroPhotoboothDispenser() {
  const [ejectKey, setEjectKey] = useState(0);
  const [isFlashing, setIsFlashing] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const photos = ["wave", "popcorn", "mail", "hug"];

  const triggerEject = () => {
    setIsFlashing(true);
    playTactileSound("shutter");
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setIsFlashing(false);
      playTactileSound("paper");
    }, 240);
    setEjectKey((prev) => prev + 1);
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* 3D Vintage Camera Kiosk Dispenser */}
      <button
        type="button"
        onClick={triggerEject}
        className="w-48 sm:w-52 bg-[#FFFDF9] rounded-3xl border-2 border-stone-200 shadow-xl p-3 relative z-20 flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-102 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5E8E] focus-visible:ring-offset-2"
        aria-label="Studio 4-cut Snap &amp; Print another sample strip"
      >
        {/* Top ambient lights */}
        <div className="w-full flex items-center justify-between px-1.5 mb-1.5">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-amber-300" />
          </div>
          <span className="text-[9px] font-mono font-bold text-stone-600 tracking-wider uppercase">
            STUDIO 4-CUT{" "}
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        </div>

        {/* Central Camera Lens with Shutter Flash Burst */}
        <div className="w-16 h-16 rounded-full bg-stone-900 border-3 border-stone-300 shadow-inner flex items-center justify-center relative my-0.5 overflow-hidden">
          <div className="w-11 h-11 rounded-full bg-stone-950 border border-stone-700 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full bg-blue-950/80 border border-blue-400/40 flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-white/40 blur-[1px] -translate-x-0.5 -translate-y-0.5" />
            </div>
          </div>
          <div className="absolute inset-0 rounded-full border border-white/20 pointer-events-none" />

          {/* Camera Flash Burst Animation */}
          {isFlashing && <span className="absolute inset-0 bg-white motion-reduce:hidden" />}
        </div>

        {/* Interactive shutter hint pill */}
        <div className="mt-1 px-2 py-0.5 rounded-full bg-stone-100 hover:bg-stone-200 border border-stone-200 text-[8px] font-mono font-bold text-stone-600 uppercase tracking-wider flex items-center gap-1">
          <PikaIcon icon={CameraDuoStrokeIcon} size={11} className="text-rose-500" />
          <span>Snap &amp; Print</span>
        </div>

        {/* Printer Dispenser Slot */}
        <div className="w-full mt-2 pt-1.5 border-t border-stone-200 flex flex-col items-center">
          <div className="w-36 h-2 bg-stone-900 rounded-full shadow-inner flex items-center justify-center">
            <div className="w-28 h-0.5 bg-black rounded-full" />
          </div>
        </div>
      </button>

      {/* Emerging 4-Cut Vertical Photo Strip with Mechanical Spring Physics */}
      <div
        key={ejectKey}
        data-printing={ejectKey > 0}
        className="sample-strip w-40 sm:w-44 bg-white p-2 rounded-b-xl shadow-2xl border-x-2 border-b-2 border-stone-200 relative z-10 -mt-2 space-y-1.5 select-none overflow-hidden"
      >
        <div className="space-y-1.5">
          {photos.map((pose, idx) => (
            <div
              key={pose}
              className="relative h-16 sm:h-[68px] rounded-md overflow-hidden bg-[#FFFDF8] border border-stone-200/80 shadow-2xs"
            >
              <Image src={`/keepsakes/${pose}.webp`} width={120} height={120} unoptimized
                className="absolute left-1/2 top-1/2 -translate-1/2 w-[108px]" alt="" />
              <div className="absolute top-0.5 left-1 px-1 py-0.2 rounded bg-black/55 text-white font-mono text-[7px] font-bold">
                0{idx + 1}
              </div>
            </div>
          ))}

          <div className="pt-0.5 text-center border-t border-stone-100 flex items-center justify-between px-1">
            <span className="text-[8px] font-mono text-stone-600 font-bold tracking-widest">
              pairfect.site
            </span>
            <span className="text-[8px] font-mono text-rose-700 font-bold">
              ♡ for two
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroLoveOrbitGraphic() {
  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    e.currentTarget.style.transform = `rotateX(${-12 * y}deg) rotateY(${12 * x}deg)`;
  }

  return (
    <div
      className="relative w-full max-w-[500px] sm:min-h-[460px] mx-auto flex flex-col items-center justify-center py-4 sm:py-6 select-none"
      style={{ perspective: 1200 }}
    >
      {/* Mobile (< sm): Compact non-overlapping partner pills above the camera */}
      <div className="grid grid-cols-2 gap-2.5 w-full max-w-[340px] mb-5 sm:hidden">
        <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/95 border border-stone-200 shadow-sm">
          <div className="relative w-9 h-9 rounded-full border-2 border-white shadow-xs overflow-hidden bg-rose-100 ring-2 ring-emerald-400/60 shrink-0">
            <Image src="/keepsakes/mail.webp" alt="" width={90} height={90} unoptimized className="size-full scale-[1.45] object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-stone-900 truncate">Jakarta</p>
            <p className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              11:24 PM <PikaIcon icon={MoonDuoStrokeIcon} size={10} className="text-indigo-500" />
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/95 border border-stone-200 shadow-sm">
          <div className="relative w-9 h-9 rounded-full border-2 border-white shadow-xs overflow-hidden bg-sky-100 ring-2 ring-rose-400/60 shrink-0">
            <Image src="/keepsakes/wave.webp" alt="" width={90} height={90} unoptimized className="size-full scale-[1.45] object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-stone-900 truncate">Calgary</p>
            <p className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              9:24 AM <PikaIcon icon={SunDuoStrokeIcon} size={10} className="text-amber-500" />
            </p>
          </div>
        </div>
      </div>

      <div
        onPointerMove={tilt}
        onPointerLeave={e => { e.currentTarget.style.transform = ""; }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative w-full flex items-center justify-center motion-safe:transition-transform duration-200"
      >
        {/* Soft Ambient Diffuse Romantic Glow (No globe behind) */}
        <div className="absolute w-80 sm:w-96 h-80 sm:h-96 rounded-full bg-[#FFE4EE]/60 blur-3xl pointer-events-none -z-10" />

        {/* Delicate Connecting Love Arc across timezones */}
        <svg
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
          viewBox="0 0 460 380"
        >
          <defs>
            <linearGradient id="heroLoveArc" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF5E8E" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#FDA4AF" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#4F86F7" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M 60 320 C 130 190 330 140 400 70"
            fill="none"
            stroke="url(#heroLoveArc)"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            strokeLinecap="round"
            className="opacity-75"
          />
        </svg>

        {/* Avatar Pod 1: Jakarta Partner (Bottom Left) */}
        <div



          style={{ transform: "translateZ(55px)" }}
          className="hidden sm:flex absolute bottom-2 left-2 z-30 flex-col items-center"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-3 border-white shadow-xl overflow-hidden bg-rose-100 ring-2 ring-emerald-400/60">
            <Image src="/keepsakes/mail.webp" alt="" width={90} height={90} unoptimized className="size-full scale-[1.45] object-cover" />
          </div>
          <div className="mt-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-stone-200 shadow-md flex items-center gap-1.5 text-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold text-stone-900">Jakarta</span>
            <span className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              11:24 PM
              <PikaIcon icon={MoonDuoStrokeIcon} size={11} className="text-indigo-500" />
            </span>
          </div>
          <CuteCursor name="You" color="pink" className="mt-1" />
        </div>

        {/* Avatar Pod 2: Calgary Partner (Top Right) */}
        <div



          style={{ transform: "translateZ(55px)" }}
          className="hidden sm:flex absolute top-2 right-2 z-30 flex-col items-center"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-3 border-white shadow-xl overflow-hidden bg-sky-100 ring-2 ring-rose-400/60">
            <Image src="/keepsakes/wave.webp" alt="" width={90} height={90} unoptimized className="size-full scale-[1.45] object-cover" />
          </div>
          <div className="mt-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-stone-200 shadow-md flex items-center gap-1.5 text-center">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold text-stone-900">Calgary</span>
            <span className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              9:24 AM
              <PikaIcon icon={SunDuoStrokeIcon} size={11} className="text-amber-500" />
            </span>
          </div>
          <CuteCursor name="Partner" color="blue" className="mt-1" />
        </div>

        {/* Centered Vintage Photobooth Camera & 4-Cut Strip Dispenser */}
        <div style={{ transform: "translateZ(30px)" }} className="relative z-20 flex flex-col items-center">
          <HeroPhotoboothDispenser />
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   5. PRIVATE & ENCRYPTED SANCTUARY SECTION
   ════════════════════════════════════════════════════════════════════════ */
function PrivateSanctuarySection() {
  return (
    <section className="w-full min-w-0 py-14 px-4 sm:px-6 max-w-[1100px] mx-auto">
        <div className="w-full rounded-3xl bg-[#FFFDFB] border border-[#F0D5DF] shadow-md p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl relative z-10">
            <KeepsakeBeans initial="hug" />
            <div className="space-y-2.5">
              <h2 className="text-2xl sm:text-4xl font-heading font-bold text-stone-900 tracking-[-0.03em] leading-tight">
                Just the two of you,{" "}
                <span className="text-[var(--action)]">
                  no third wheels
                </span>
                .
              </h2>
              <p className="text-xs sm:text-sm font-sans text-stone-600 leading-relaxed">
                Your room is invite-only. Pairfect encrypts private letters and whispers with AES-256. No public feed or ads.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0 relative z-10">
            <Link prefetch={false}
              href="/onboarding"
              className="px-6 py-3.5 rounded-xl bg-[var(--action)] hover:brightness-90 active:scale-[0.97] text-white font-heading text-sm font-bold shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <span>Open Your Room</span>
              <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
            </Link>
            <p className="text-[11px] font-mono text-stone-500 flex items-center gap-1.5">
              <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} className="text-rose-500" />
              Private partner invitation
            </p>
          </div>
        </div>
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   7. FAQ ACCORDION SECTION
   ════════════════════════════════════════════════════════════════════════ */
function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);



  return (
    <section id="faq" className="w-full min-w-0 py-20 px-4 sm:px-6 max-w-[880px] mx-auto space-y-10">
      <h2 className="text-3xl sm:text-5xl font-heading font-black text-stone-900 tracking-tight">
        Questions couples ask.
      </h2>

      <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="py-5">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${idx}`}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full min-h-[44px] flex items-center justify-between text-left group cursor-pointer"
              >
                <span className="font-heading font-bold text-base sm:text-lg text-stone-900 group-hover:text-rose-600 transition-colors">
                  {faq.q}
                </span>
                <span className="text-stone-600 group-hover:text-stone-900 ml-4 shrink-0">
                  <PikaIcon
                    icon={isOpen ? MultipleCrossCancelDuoStrokeIcon : PlusDuoStrokeIcon}
                    size={16}
                  />
                </span>
              </button>
                {isOpen && (
                  <div
                    id={`faq-panel-${idx}`}




                    className="overflow-hidden"
                  >
                    <p className="mt-3 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                      {faq.a}
                    </p>
                  </div>
                )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   8. MAIN EXPORT: LANDING CONTENT COMPONENT
   ════════════════════════════════════════════════════════════════════════ */
export default function LandingContent() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-white text-stone-900 font-sans selection:bg-rose-100 selection:text-rose-900">

      {/* Clean White Sticky Navbar */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-stone-200/80 sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <Link prefetch={false} href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
            <PairfectLogo size="lg" />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-4 xl:space-x-7 text-xs font-mono font-bold text-stone-600 uppercase tracking-wider">
            <a href="#activities" className="hover:text-stone-900 transition-colors">
              Activities
            </a>
            <Link prefetch={false} href="/photo-booth" className="hover:text-stone-900 transition-colors">
              Photobooth
            </Link>
            <Link prefetch={false} href="/cinema" className="hover:text-stone-900 transition-colors">
              Cinema
            </Link>
            <Link prefetch={false} href="/bouquet" className="hover:text-stone-900 transition-colors">
              Bouquets
            </Link>
            <Link prefetch={false} href="/love-letter" className="hover:text-stone-900 transition-colors">
              Letters
            </Link>
            <Link prefetch={false} href="/pricing" className="hover:text-stone-900 transition-colors">
              Pricing
            </Link>
            <a href="#faq" className="hover:text-stone-900 transition-colors">
              FAQ
            </a>
          </nav>

          {/* Account actions */}
          <div className="flex items-center gap-3">
            <Link prefetch={false}
              href="/login"
              className="inline-flex shrink-0 items-center whitespace-nowrap text-xs font-semibold text-stone-700 hover:text-stone-900 min-h-11 py-2 transition-colors"
            >
              Sign In
            </Link>
            <Link prefetch={false} href="/signup"
              className="hidden sm:inline-flex min-h-11 px-5 rounded-xl bg-[var(--action)] text-white font-bold text-sm items-center hover:brightness-90">
              Join free
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="lg:hidden w-11 h-11 rounded-xl border border-stone-200 bg-white text-stone-800 flex items-center justify-center cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? (
                <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={18} />
              ) : (
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path d="M2.5 4.5H15.5M2.5 9H15.5M2.5 13.5H15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Navigation Drawer */}
          {mobileMenuOpen && (
            <nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"




              className="lg:hidden overflow-hidden border-t border-stone-200 bg-white"
            >
              <div className="px-4 py-3 flex flex-col gap-1 text-xs font-mono font-bold uppercase tracking-wider text-stone-700">
                <Link href="/signup" prefetch={false} className="min-h-11 px-3 flex items-center text-[var(--action)]">Join free</Link>
                <a href="#activities" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Activities</a>
                <Link prefetch={false} href="/photo-booth" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Photobooth</Link>
                <Link prefetch={false} href="/cinema" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Cozy Cinema</Link>
                <Link prefetch={false} href="/bouquet" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Bouquets</Link>
                <Link prefetch={false} href="/love-letter" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Letters</Link>
                <Link prefetch={false} href="/pricing" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Pricing</Link>
                <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">FAQ</a>
              </div>
            </nav>
          )}
      </header>

      <main id="main-content" className="flex-1 w-full min-w-0">
      {/* Hero Section with Clean Warm Blush Wash (Zero Grid) */}
      <section className="relative overflow-hidden pt-12 sm:pt-16 pb-16">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[560px] bg-gradient-to-b from-[#FFE8F0] via-[#FFF5F8] to-transparent" />
        </div>

        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">

            {/* Left Column: Pairfect IP, Headlines, Interactive Cursors, CTAs */}
            <div className="lg:col-span-7 space-y-6 text-left relative">

              {/* Pairfect CoupleBeans Main Character IP */}
              <div className="flex items-center">
                <KeepsakeBeans initial="wave" />
              </div>

              {/* Headline */}
              <div className="relative">
                <h1 className="text-4xl sm:text-6xl md:text-[4.4rem] font-heading font-bold text-stone-900 tracking-[-0.035em] leading-[1.04]">
                  A Private Sanctuary for{" "}
                  <span className="text-[var(--action)]">
                    Two Hearts
                  </span>
                </h1>
              </div>

              {/* Genuine Pairfect Subtitle */}
              <p className="text-base sm:text-lg font-sans text-stone-600 leading-relaxed max-w-xl">
                Take photos together from two phones, play a game, or leave a sealed letter for your partner to open later.
              </p>

              {/* Activity shortcuts */}
              <div className="relative pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#activities"
                    className="min-h-[52px] px-3 sm:px-7 py-3.5 rounded-xl bg-[var(--action)] hover:brightness-90 active:scale-[0.97] text-white font-heading text-sm font-bold shadow-[0_10px_24px_-8px_rgba(232,82,125,0.55)] transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span>Pick an activity</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </a>
                  <Link
                    href="/photo-booth" prefetch={false}
                    className="min-h-[52px] px-3 sm:px-7 py-3.5 rounded-xl border-2 border-stone-900 bg-white hover:bg-stone-50 active:scale-[0.97] text-stone-900 font-heading text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-2"
                  >
                    <PikaIcon icon={CameraDuoStrokeIcon} size={15} className="text-rose-500" />
                    <span>Open photobooth</span>
                  </Link>
                </div>
              </div>

              <p className="text-sm text-stone-600">
                No download.{" "}
                <a href="#free-tools" className="font-semibold text-[var(--action)] underline underline-offset-4">
                  Try free tools without signing in
                </a>
              </p>
            </div>

            {/* Interactive booth preview */}
            <div className="lg:col-span-5 flex justify-center">
              <HeroLoveOrbitGraphic />
            </div>

          </div>
        </div>
      </section>

      <DeferredSection id="activities"><ActivitiesCarousel /></DeferredSection>
      <DeferredSection><Clothesline /></DeferredSection>

      {/* Private & Encrypted Sanctuary Section */}
      <PrivateSanctuarySection />

      <section aria-labelledby="free-tools" className="mx-auto w-full max-w-[1040px] px-5 py-12 sm:py-16">
        <h2 id="free-tools" className="text-3xl sm:text-4xl font-heading font-bold tracking-tight">Make something for them</h2>
        <p className="mt-3 text-stone-600">Free to make and download. No sign-in needed.</p>
        <div className="mt-6 grid gap-x-8 sm:grid-cols-3">
          {([
            ["photo-booth", "Solo photo booth", "camera"],
            ["love-letter", "Love letter maker", "letter"],
            ["bouquet", "Virtual bouquet maker", "flowers"],
          ] as const).map(([slug, title, image]) => (
            <Link key={slug} prefetch={false} href={`/tools/${slug}`}
              className="group flex items-center gap-4 border-b border-stone-200 py-4 text-base font-bold hover:text-[var(--action)] sm:flex-col sm:items-start">
              <StudioObject name={image} animated={image !== "flowers"}
                className="w-[84px] sm:w-[210px] sm:self-center motion-safe:transition-transform motion-safe:group-hover:-rotate-3" />
              <span className="flex items-center gap-2">{title} <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} /></span>
            </Link>
          ))}
        </div>
        <nav aria-label="Ideas for two" className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-stone-700">
          <Link className="py-3 underline underline-offset-4" href="/long-distance-relationship-activities" prefetch={false}>Long-distance date ideas</Link>
          <Link className="py-3 underline underline-offset-4" href="/online-games-for-couples" prefetch={false}>Games for couples</Link>
          <Link className="py-3 underline underline-offset-4" href="/best-couples-apps" prefetch={false}>Compare couples apps</Link>
        </nav>
      </section>

      {/* FAQ Accordion */}
      <FaqSection />
      </main>

      {/* Clean, Honest Footer Aligned with Pairfect Policies */}
      <footer className="w-full min-w-0 border-t border-stone-200 py-12 px-4 sm:px-8 bg-white">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Brand Logo */}
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <Link prefetch={false} href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
              <PairfectLogo size="md" />
            </Link>
            <div className="hidden sm:block h-4 w-px bg-stone-300" />
            <p className="text-xs text-stone-500 font-sans">
              A private relationship sanctuary built strictly for two. Zero ads. Encrypted memories.
            </p>
          </div>

          {/* Genuine & Relevant Links (No fake features or dead routes) */}
          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-xs font-mono text-stone-600">
            <Link prefetch={false} href="/privacy" className="hover:text-rose-600 transition-colors">
              Privacy &amp; Terms
            </Link>
            <Link prefetch={false} href="/cinema" className="hover:text-rose-600 transition-colors">
              Cozy Cinema
            </Link>
            <Link prefetch={false} href="/photo-booth" className="hover:text-rose-600 transition-colors">
              Virtual Photobooth
            </Link>
            <Link prefetch={false} href="/play" className="hover:text-rose-600 transition-colors">
              Activities
            </Link>
            <a
              href="mailto:pairfect.site@yahoo.com"
              className="text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 transition-colors"
            >
              <span>pairfect.site@yahoo.com</span>
            </a>
          </div>

          {/* Clean Copyright & Sanctuary Policy */}
          <div className="text-center md:text-right space-y-1">
            <p className="text-xs text-stone-600 font-mono">
              &copy; 2026 pairfect.site &middot; private room for two
            </p>
            <p className="text-[11px] text-stone-600 font-mono">
              No public feeds &middot; No data selling &middot; Invite-only rooms
            </p>
          </div>
        </div>
      </footer>

    </div>
  );
}
