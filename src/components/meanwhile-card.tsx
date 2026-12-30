"use client";

import React, { useState, useEffect } from "react";
import { PikaIcon } from "@pikaicons/react";
import {
  CloudSunDuoStrokeIcon,
  MapPinDuoStrokeIcon,
  MoonDuoStrokeIcon,
  PencilEditDuoStrokeIcon,
} from "@pikaicons/core-free";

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

function getCityKey(city: MeanwhileProfileShape["city"]): string {
  if (!city) return "";
  if (typeof city === "string") return city;
  return `${city.name ?? ""}|${city.country ?? ""}|${city.timezone ?? ""}`;
}

export default function MeanwhileCard({
  userProfile,
  partnerProfile,
  onOpenCitySelector,
}: MeanwhileCardProps) {
  const [data, setData] = useState<MeanwhileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [partnerTime, setPartnerTime] = useState<string>("");

  const userCityKey = getCityKey(userProfile?.city);
  const partnerCityKey = getCityKey(partnerProfile?.city);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/meanwhile", { signal: controller.signal });
        if (res.ok && !controller.signal.aborted) {
          const json = (await res.json()) as MeanwhileData;
          if (!controller.signal.aborted) {
            setData(json);
          }
        }
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError") ||
          (typeof DOMException !== "undefined" &&
            err instanceof DOMException &&
            err.name === "AbortError")
        ) {
          return;
        }
        console.error("Failed to fetch meanwhile data:", err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => {
      controller.abort();
    };
  }, [userCityKey, partnerCityKey]);

  // Minute-only clock updater for partner's local timezone
  useEffect(() => {
    const partnerTimezone = data?.partner?.timezone;
    if (!partnerTimezone) return;

    const updateClock = () => {
      try {
        const formatted = new Date().toLocaleTimeString("en-US", {
          timeZone: partnerTimezone,
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });
        setPartnerTime(formatted);
      } catch {
        setPartnerTime("");
      }
    };

    updateClock();
    const interval = setInterval(updateClock, 60_000);
    return () => clearInterval(interval);
  }, [data?.partner?.timezone]);

  const partnerName = partnerProfile?.display_name?.trim() || data?.partnerName || "your partner";

  // Loading shimmer (single compact row)
  if (loading && !data) {
    return (
      <div
        role="status"
        aria-label="Loading partner sky"
        className="w-full min-h-12 px-4 py-3 rounded-2xl bg-[#FFFDFB] border border-[var(--hairline)] flex items-center justify-between gap-3"
      >
        <div className="h-3.5 w-44 rounded-full bg-[#F5E4EA] motion-safe:animate-pulse" />
        <div className="h-3.5 w-16 rounded-full bg-[#F5E4EA] motion-safe:animate-pulse shrink-0" />
        <span className="sr-only">Loading partner sky…</span>
      </div>
    );
  }

  if (!data || data.state === "no_pair") {
    return null;
  }

  // Neither has city set
  if (data.state === "no_city") {
    return (
      <button
        type="button"
        onClick={onOpenCitySelector}
        className="w-full min-h-12 px-4 py-3 rounded-2xl bg-[#FFFDFB] hover:bg-[#FFF6F9] border border-[var(--border)] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0 text-xs sm:text-[13px] font-medium text-[var(--text)]">
          <PikaIcon
            icon={MapPinDuoStrokeIcon}
            size={16}
            aria-hidden="true"
            className="text-[var(--action)] shrink-0"
          />
          <span className="leading-snug">
            Share cities to see {partnerName}&apos;s time &amp; weather
          </span>
        </span>
        <span className="text-xs font-heading font-bold text-[var(--action)] shrink-0 whitespace-nowrap">
          Set city →
        </span>
      </button>
    );
  }

  // User has city, waiting on partner
  if (data.state === "waiting_partner") {
    const youCity = data.you?.city || "your city";
    return (
      <button
        type="button"
        onClick={onOpenCitySelector}
        className="w-full min-h-12 px-4 py-3 rounded-2xl bg-[#FFFDFB] hover:bg-[#FFF6F9] border border-[var(--border)] flex items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0 text-xs sm:text-[13px] font-medium text-[var(--text)]">
          <PikaIcon
            icon={MapPinDuoStrokeIcon}
            size={16}
            aria-hidden="true"
            className="text-[var(--action)] shrink-0"
          />
          <span className="leading-snug">
            You&apos;re in {youCity} · waiting for {partnerName}
          </span>
        </span>
        <span className="text-xs font-heading font-bold text-[var(--action)] shrink-0 whitespace-nowrap">
          Change
        </span>
      </button>
    );
  }

  // Complete: both cities shared — Sky Companion Strip
  if (data.state === "complete" && data.partner) {
    const isNight = data.partnerWeather ? !data.partnerWeather.isDay : false;
    const youCity = data.you?.city;
    const distanceLabel = data.distance?.label;
    const yWeather = data.yourWeather;

    return (
      <button
        type="button"
        onClick={onOpenCitySelector}
        className="w-full min-h-12 px-4 py-3 rounded-2xl bg-[#EEF5FC] hover:bg-[#E4EFFB] border border-[#D4E4F5] text-left transition-colors duration-150 cursor-pointer"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 min-w-0">
            <PikaIcon
              icon={isNight ? MoonDuoStrokeIcon : CloudSunDuoStrokeIcon}
              size={16}
              aria-hidden="true"
              className="text-[#2B5B8C] shrink-0"
            />
            <span className="font-heading font-bold text-xs sm:text-[13px] text-[#1F2D3D] truncate tabular-nums">
              {data.partner.city}
              {partnerTime ? ` · ${partnerTime}` : ""}
            </span>
          </span>

          {data.partnerWeather && (
            <span className="text-xs font-medium text-[#2D4E6E] tabular-nums shrink-0">
              {data.partnerWeather.description} · {Math.round(data.partnerWeather.temperature)}°C
            </span>
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between gap-3 pt-2 mt-2 border-t border-[#D4E4F5] text-xs text-[#2D4E6E]">
          <span className="truncate tabular-nums">
            {distanceLabel ? distanceLabel : "Connected across the map"}
            {youCity && yWeather
              ? ` · Your sky (${youCity}): ${Math.round(yWeather.temperature)}°C · ${yWeather.description}`
              : youCity
              ? ` · Your sky: ${youCity}`
              : ""}
          </span>
          <span className="inline-flex items-center gap-1 font-heading font-bold text-[#2B5B8C] shrink-0">
            <PikaIcon icon={PencilEditDuoStrokeIcon} size={12} aria-hidden="true" />
            <span>Edit</span>
          </span>
        </div>

        <span className="sr-only"> — update your city</span>
      </button>
    );
  }

  return null;
}
