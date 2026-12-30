"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CloudRainDuoStrokeIcon,
  CloudSunDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  MapPinDuoStrokeIcon,
  MoonDuoStrokeIcon,
  PencilEditDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SendPlaneHorizontalDuoStrokeIcon,
  SunDuoStrokeIcon,
  WaterDropletDuoStrokeIcon,
} from "@pikaicons/core-free";
import {
  CoupleBeanPortrait,
  CoupleConnectionBridge,
} from "@/components/meanwhile-connection";
import { getTimeOfDay } from "@/lib/weather-codes";
import { useNotifications } from "@/components/providers/notification-provider";
import { toast } from "@/components/ui/toast";

interface MeanwhileData {
  state: "no_city" | "waiting_partner" | "no_pair" | "complete";
  you?: { city: string; country: string; timezone: string } | null;
  partner?: { city: string; country: string; timezone: string } | null;
  partnerName?: string;
  distance?: {
    miles: number;
    km: number;
    label: string;
  };
  partnerWeather?: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    weatherCode: number;
    description: string;
    icon: string;
    isDay: boolean;
    updatedAt: string;
  };
  yourWeather?: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    description: string;
    icon: string;
  };
}

interface MeanwhileProfileShape {
  display_name?: string | null;
  avatar_url?: string | null;
  city?: string | { name?: string; country?: string; timezone?: string } | null;
}

interface MeanwhileCardProps {
  userProfile: MeanwhileProfileShape | null;
  partnerProfile: MeanwhileProfileShape | null;
  onOpenCitySelector: () => void;
  compact?: boolean;
}

const MICROCOPY_QUOTES = [
  "Same sky, different places.",
  "Miles may lie between us, but we share the same sky.",
  "One little window into their day.",
  "Different places. Same story.",
  "Distance makes the little moments mean more.",
];

function getTimezoneOffsetLabel(yourTz?: string, partnerTz?: string): string {
  if (!partnerTz) return "";
  try {
    const now = new Date();
    const tzA = yourTz || Intl.DateTimeFormat().resolvedOptions().timeZone;
    const getMinutes = (tz: string) => {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        timeZoneName: "shortOffset",
      }).formatToParts(now);
      const raw = parts.find((part) => part.type === "timeZoneName")?.value || "GMT";
      const match = raw.match(/GMT([+-])(\d+)(?::(\d+))?/);
      if (!match) return 0;
      const sign = match[1] === "-" ? -1 : 1;
      return sign * (parseInt(match[2], 10) * 60 + parseInt(match[3] || "0", 10));
    };
    const diff = getMinutes(partnerTz) - getMinutes(tzA);
    if (diff === 0) return "Same timezone";
    const abs = Math.abs(diff);
    const hrs = Math.floor(abs / 60);
    const mins = abs % 60;
    const dur = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    return diff > 0 ? `${dur} ahead` : `${dur} behind`;
  } catch {
    return "";
  }
}

function AtmosphericBg() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-[28px] opacity-30">
      <svg className="w-full h-full" viewBox="0 0 400 240" fill="none" preserveAspectRatio="none">
        <circle cx="340" cy="48" r="88" fill="url(#meanwhileSkyGlow)" opacity="0.65" />
        <circle cx="64" cy="56" r="76" fill="url(#meanwhileRoseGlow)" opacity="0.55" />
        <path
          d="M 0 185 Q 140 148 250 188 T 400 172 L 400 240 L 0 240 Z"
          fill="var(--rose)"
          opacity="0.14"
        />
        <defs>
          <radialGradient id="meanwhileSkyGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#BFDBFE" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="meanwhileRoseGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5CAD6" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#F5EFE6" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}

export default function MeanwhileCard({
  userProfile,
  partnerProfile,
  onOpenCitySelector,
  compact = false,
}: MeanwhileCardProps) {
  const [data, setData] = useState<MeanwhileData | null>(null);
  const [loading, setLoading] = useState(true);
  const { sendPing } = useNotifications();
  const [sendingPing, setSendingPing] = useState(false);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [partnerTime, setPartnerTime] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/meanwhile");
        if (res.ok && !cancelled) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error("Failed to fetch meanwhile data:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userProfile?.city, partnerProfile?.city]);

  // Live ticking clock for partner's timezone
  useEffect(() => {
    if (!data?.partner?.timezone) return;

    const updateClock = () => {
      try {
        const now = new Date();
        const formatted = now.toLocaleTimeString("en-US", {
          timeZone: data.partner?.timezone,
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });
        setPartnerTime(formatted);
      } catch {
        setPartnerTime("8:42 PM");
      }
    };

    updateClock();
    const interval = setInterval(updateClock, 60000);
    return () => clearInterval(interval);
  }, [data?.partner?.timezone]);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuoteIndex(Math.floor(Math.random() * MICROCOPY_QUOTES.length));
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const partnerName = partnerProfile?.display_name || data?.partnerName || "Partner";
  const myName = userProfile?.display_name || "You";

  // COMPACT MODE (Board 03 Mobile Home): show local time & weather strip only when shared
  if (compact) {
    if (loading || !data || data.state === "no_pair" || data.state === "waiting_partner") {
      return null;
    }
    if (data.state === "no_city") {
      return (
        <button
          type="button"
          onClick={onOpenCitySelector}
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FAF3F6] hover:bg-[#FFF0F5] border border-[#F1DFE6] text-xs text-[#5A424E] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 font-medium">
            <PikaIcon icon={MapPinDuoStrokeIcon} size={14} className="text-[var(--action,#B42854)] shrink-0" />
            <span>Share cities to see {partnerName}&apos;s local time &amp; weather</span>
          </span>
          <span className="text-[var(--action,#B42854)] font-semibold shrink-0">Set →</span>
        </button>
      );
    }
    if (data.state === "complete" && data.partner) {
      const isNight = data.partnerWeather ? !data.partnerWeather.isDay : false;
      return (
        <button
          type="button"
          onClick={onOpenCitySelector}
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#EEF5FC] hover:bg-[#E4EFFB] border border-[#D8E7F6] text-xs text-[#1F2D3D] transition-colors cursor-pointer text-left"
        >
          <span className="flex items-center gap-2 min-w-0 font-medium">
            <PikaIcon
              icon={isNight ? MoonDuoStrokeIcon : CloudSunDuoStrokeIcon}
              size={15}
              className="text-[#3A6594] shrink-0"
            />
            <span className="truncate">
              {data.partner.city}
              {partnerTime ? ` · ${partnerTime.toLowerCase()}` : ""}
            </span>
          </span>
          {data.partnerWeather && (
            <span className="text-[#3A536E] shrink-0 tabular-nums font-medium">
              {data.partnerWeather.description} · {Math.round(data.partnerWeather.temperature)}°C
            </span>
          )}
        </button>
      );
    }
    return null;
  }

  // STATE 1: Loading
  if (loading && !data) {
    return (
      <div className="w-full p-8 rounded-[28px] border border-[var(--border)] bg-[var(--bg-secondary)] flex flex-col items-center justify-center min-h-[280px] shadow-sm space-y-3">
        <PikaIcon icon={RefreshDuoStrokeIcon} size={20} className="text-[var(--burgundy)] animate-spin" />
        <p className="text-xs font-mono text-[var(--text-soft)] uppercase tracking-wider">
          Connecting your skies...
        </p>
      </div>
    );
  }

  // STATE 2: Neither has a city set
  if (data?.state === "no_city") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="relative w-full p-8 sm:p-10 rounded-[28px] border border-[var(--border)] bg-[var(--bg-secondary)] shadow-crafted-card flex flex-col items-center text-center space-y-5 overflow-hidden paper-grain"
      >
        <div className="w-14 h-14 rounded-2xl bg-[var(--rose)]/20 text-[var(--burgundy)] flex items-center justify-center shadow-xs">
          <PikaIcon icon={MapPinDuoStrokeIcon} size={26} />
        </div>

        <div className="space-y-2 max-w-md">
          <p className="font-sans text-[11px] font-semibold tracking-wide text-[var(--burgundy)]">
            Meanwhile Proximity
          </p>
          <h2 className="typo-display text-2xl sm:text-3xl text-[var(--text)]">
            Where in the world are you two?
          </h2>
          <p className="font-sans text-xs text-[var(--text-soft)] leading-relaxed">
            Choose your city so Pairfect can show your distance, {partnerName}&apos;s local weather and local time. Your exact location is never shared.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCitySelector}
          className="btn-primary py-3 px-8 text-xs font-mono uppercase tracking-widest cursor-pointer shadow-md transition-transform hover:scale-[1.02] active:scale-[0.97] inline-flex items-center gap-2"
        >
          <span>Choose Your City</span>
          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
        </button>
      </motion.div>
    );
  }

  // STATE 3: Current user has city, partner does not
  if (data?.state === "waiting_partner") {
    const myCityName = data.you?.city || "your city";
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="relative w-full p-8 sm:p-10 rounded-[28px] border border-[var(--border)] bg-[var(--bg-secondary)] shadow-crafted-card flex flex-col items-center text-center space-y-5 overflow-hidden paper-grain"
      >
        <div className="w-14 h-14 rounded-2xl bg-[var(--rose)]/20 text-[var(--burgundy)] flex items-center justify-center shadow-xs">
          <PikaIcon icon={HeartDuoStrokeIcon} size={26} />
        </div>

        <div className="space-y-2 max-w-md">
          <p className="font-sans text-[11px] font-semibold tracking-wide text-[var(--burgundy)]">
            Meanwhile Proximity
          </p>
          <h2 className="typo-display text-2xl sm:text-3xl text-[var(--text)]">
            You&apos;re in {myCityName}
          </h2>
          <p className="font-sans text-xs text-[var(--text-soft)] leading-relaxed">
            Ask {partnerName} to choose their city in Pairfect so you can see your distance, their local weather, and local time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenCitySelector}
            className="btn-secondary py-2.5 px-5 text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <PikaIcon icon={PencilEditDuoStrokeIcon} size={14} />
            <span>Change My City</span>
          </button>
        </div>
      </motion.div>
    );
  }

  // STATE 4: FULL MEANWHILE EXPERIENCE
  if (!data?.you?.city || !data?.partner?.city) {
    return null;
  }
  const youCity = data.you.city;
  const partnerCity = data.partner.city;
  const distanceLabel = data.distance?.label || "Connected across the map";
  const pWeather = data.partnerWeather;
  const yWeather = data.yourWeather;
  const timeInfo = getTimeOfDay(data.partner.timezone || "UTC");
  const isYourDay = new Date().getHours() >= 6 && new Date().getHours() < 19;
  const timezoneDeltaLabel = getTimezoneOffsetLabel(data?.you?.timezone, data?.partner?.timezone);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      className="relative w-full rounded-[28px] border border-[var(--border)] bg-[var(--bg-secondary)] shadow-crafted-hero overflow-hidden paper-grain p-6 sm:p-8 space-y-7"
    >
      <AtmosphericBg />

      {/* 1. HEADER & DISTANCE */}
      <div className="relative z-10 flex flex-col items-center text-center space-y-2">
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5 text-[11px] font-sans uppercase tracking-[0.14em] text-[var(--burgundy)] font-semibold">
            <PikaIcon icon={HeartDuoStrokeIcon} size={14} />
            <span>Meanwhile</span>
          </div>

          <button
            type="button"
            onClick={onOpenCitySelector}
            className="text-[10px] font-mono text-[var(--text-soft)] hover:text-[var(--burgundy)] transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Change your city"
          >
            <PikaIcon icon={PencilEditDuoStrokeIcon} size={13} />
            <span className="hidden sm:inline">Change City</span>
          </button>
        </div>

        <h2 className="font-display font-bold text-4xl sm:text-5xl text-[var(--text)] tracking-tight pt-1 tabular-nums">
          {distanceLabel}
        </h2>
      </div>

      {/* 2. HANDCRAFTED PAIRFECT BEAN PORTRAITS + LIVING CONNECTION BRIDGE */}
      <div className="relative z-10 py-2 flex items-center justify-between max-w-xl mx-auto w-full px-1 sm:px-6">
        <CoupleBeanPortrait
          variant="you"
          name={myName}
          city={youCity}
          isDay={isYourDay}
          temperature={yWeather?.temperature}
          photoUrl={userProfile?.avatar_url}
        />

        <CoupleConnectionBridge distanceLabel={distanceLabel} sublabel={timezoneDeltaLabel} />

        <CoupleBeanPortrait
          variant="partner"
          name={partnerName}
          city={partnerCity}
          isDay={pWeather?.isDay ?? timeInfo.period !== "night"}
          temperature={pWeather?.temperature}
          photoUrl={partnerProfile?.avatar_url}
        />
      </div>

      {/* 3. THEIR SKY & LOCAL TIME GRID */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Partner Weather Card */}
        <div className="p-5 rounded-[22px] border border-[var(--border)] bg-[var(--paper-warm)] shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="text-[9px] font-mono uppercase tracking-widest text-[var(--text-soft)] font-bold">
              THEIR SKY · {partnerCity}
            </span>
            <PikaIcon
              icon={pWeather?.isDay === false ? MoonDuoStrokeIcon : CloudSunDuoStrokeIcon}
              size={18}
              className="text-[var(--burgundy)]"
            />
          </div>

          <div className="flex items-baseline justify-between">
            <div>
              <div className="font-heading font-black text-4xl sm:text-5xl text-[var(--text)] leading-none tabular-nums">
                {pWeather ? `${pWeather.temperature}°C` : "—"}
              </div>
              <p className="font-sans font-medium text-xs text-[var(--text-soft)] mt-1">
                {pWeather ? `${pWeather.description} · Feels like ${pWeather.feelsLike}°` : "Live weather unavailable"}
              </p>
            </div>
          </div>

          {pWeather && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)] text-[10px] font-mono text-[var(--text-soft)] tabular-nums">
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={WaterDropletDuoStrokeIcon} size={13} className="text-[var(--burgundy)]" />
                <span>Hum {pWeather.humidity}%</span>
              </div>
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={CloudSunDuoStrokeIcon} size={13} className="text-[var(--burgundy)]" />
                <span>Wind {pWeather.windSpeed}km/h</span>
              </div>
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={CloudRainDuoStrokeIcon} size={13} className="text-[var(--burgundy)]" />
                <span>Rain {pWeather.precipitation}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Partner Local Time Card */}
        <div className="p-5 rounded-[22px] border border-[var(--border)] bg-[var(--paper-warm)] shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="text-[9px] font-mono uppercase tracking-widest text-[var(--text-soft)] font-bold">
              THEIR LOCAL TIME · {partnerCity}
            </span>
            <PikaIcon
              icon={timeInfo.period === "night" ? MoonDuoStrokeIcon : SunDuoStrokeIcon}
              size={18}
              className={timeInfo.period === "night" ? "text-[var(--burgundy)]" : "text-amber-500"}
            />
          </div>

          <div>
            <div className="font-heading font-black text-4xl sm:text-5xl text-[var(--text)] leading-none tabular-nums">
              {partnerTime || "—"}
            </div>
            <p className="font-sans font-medium text-sm text-[var(--burgundy)] mt-1.5">
              {timeInfo.label}
            </p>
          </div>

          {yWeather && (
            <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between text-[11px] font-sans text-[var(--text-soft)]">
              <span>YOUR SKY ({youCity})</span>
              <span className="font-semibold text-[var(--text)] tabular-nums">
                {yWeather.temperature}°C · {yWeather.description}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 4. EMOTIONAL MICROCOPY & CTAs */}
      <div className="relative z-10 pt-2 flex flex-col items-center text-center space-y-5">
        <p className="font-sans font-medium text-base sm:text-lg text-[var(--burgundy)] leading-relaxed max-w-lg">
          &ldquo;{MICROCOPY_QUOTES[quoteIndex]}&rdquo;
        </p>

        <div className="flex items-center gap-3 flex-wrap justify-center">
          <button
            type="button"
            disabled={sendingPing}
            onClick={async () => {
              if (sendingPing) return;
              setSendingPing(true);
              try {
                const res = await sendPing("Thinking of you from across the map");
                if (res.success) toast.success("Sent a gentle nudge to your partner!");
                else toast.error(res.message || "Couldn't send nudge right now.");
              } finally {
                setSendingPing(false);
              }
            }}
            className="btn-primary py-3 px-7 text-xs font-mono uppercase tracking-widest inline-flex items-center gap-2 rounded-full shadow-md transition-transform hover:scale-[1.02] active:scale-[0.97] disabled:opacity-60 cursor-pointer"
          >
            <PikaIcon icon={SendPlaneHorizontalDuoStrokeIcon} size={14} />
            <span>{sendingPing ? "Sending…" : "Send a Ping"}</span>
          </button>

          <Link
            href="/love-letter"
            className="btn-secondary py-3 px-7 text-xs font-mono uppercase tracking-widest inline-flex items-center gap-2 rounded-full border-[var(--border)] bg-[var(--paper-warm)] text-[var(--text)] hover:border-[var(--burgundy)] active:scale-[0.97]"
          >
            <PikaIcon icon={EnvelopeDuoStrokeIcon} size={14} className="text-[var(--burgundy)]" />
            <span>Write a Letter</span>
          </Link>
        </div>

        <p className="text-[9px] font-mono text-[var(--text-soft)] opacity-60 pt-2">
          Weather data provided by Open-Meteo · City-level proximity only
        </p>
      </div>
    </motion.div>
  );
}
