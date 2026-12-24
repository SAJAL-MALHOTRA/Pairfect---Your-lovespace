"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  MIN_FREQUENCY,
  MAX_FREQUENCY,
  PRESET_STATIONS,
  WhisperNote,
} from "@/lib/whisper/types";
import {
  playStaticNoise,
  playRadioClick,
  playStationLockChime,
} from "@/lib/whisper/audio-fx";
import "./retro-radio.css";

interface RetroRadioProps {
  frequency: number;
  onFrequencyChange: (freq: number) => void;
  activeWhisper?: WhisperNote | null;
  isPlaying?: boolean;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onOpenRecorder: () => void;
  onOpenArchive: () => void;
  whispers?: WhisperNote[];
  className?: string;
}

const FM_SCALE_MARKS = [88, 90, 92, 94, 96, 98];
const AM_SCALE_MARKS = ["540", "700", "900", "1200", "1600"];

// Exact horizontal bounds of the 4 blank ivory Bakelite push-buttons on the 1200×900 studio plate
const SWITCH_SLOTS = [
  { id: "archive", left: "57.25%", width: "4.42%", label: "Archive" },
  { id: "scan", left: "62.08%", width: "4.42%", label: "Scan" },
  { id: "record", left: "67.00%", width: "4.42%", label: "Rec" },
  { id: "mute", left: "71.75%", width: "4.50%", label: "Audio" },
] as const;

export function RetroRadio({
  frequency,
  onFrequencyChange,
  activeWhisper,
  isPlaying = false,
  isMuted = false,
  onToggleMute,
  onOpenRecorder,
  onOpenArchive,
  whispers = [],
  className = "",
}: RetroRadioProps) {
  const safeFrequency =
    typeof frequency === "number" && Number.isFinite(frequency)
      ? frequency
      : parseFloat(String(frequency)) || 91.7;

  const [isDraggingKnob, setIsDraggingKnob] = useState(false);
  const [pressedSwitch, setPressedSwitch] = useState<string | null>(null);

  const dialRef = useRef<HTMLDivElement>(null);
  const tuningKnobRef = useRef<HTMLDivElement>(null);
  const dialDraggingRef = useRef(false);
  const knobDraggingRef = useRef(false);
  const lastStaticAtRef = useRef(0);
  const switchTimerRef = useRef<number | null>(null);
  const latestFreqRef = useRef(safeFrequency);
  const dragStartRef = useRef<{ startX: number; startFreq: number }>({
    startX: 0,
    startFreq: safeFrequency,
  });

  useEffect(() => {
    latestFreqRef.current = safeFrequency;
  }, [safeFrequency]);

  const knobAngle = useMemo(() => {
    const range = MAX_FREQUENCY - MIN_FREQUENCY;
    const ratio = Math.max(0, Math.min(1, (safeFrequency - MIN_FREQUENCY) / range));
    return ratio * 260 - 130;
  }, [safeFrequency]);

  const needlePercent = useMemo(() => {
    const range = MAX_FREQUENCY - MIN_FREQUENCY;
    const ratio = Math.max(0, Math.min(1, (safeFrequency - MIN_FREQUENCY) / range));
    return 5 + ratio * 90;
  }, [safeFrequency]);

  const whisperMarkers = useMemo(() => {
    const range = MAX_FREQUENCY - MIN_FREQUENCY;
    const seen = new Set<number>();
    const points: Array<{ freq: number; pct: number }> = [];
    whispers.forEach((w) => {
      const f =
        typeof w.frequency === "number" && Number.isFinite(w.frequency)
          ? w.frequency
          : parseFloat(String(w.frequency));
      if (!Number.isFinite(f)) return;
      const rounded = Math.round(f * 10) / 10;
      if (seen.has(rounded)) return;
      seen.add(rounded);
      const ratio = Math.max(0, Math.min(1, (rounded - MIN_FREQUENCY) / range));
      points.push({ freq: rounded, pct: 5 + ratio * 90 });
    });
    return points;
  }, [whispers]);

  const activePreset = useMemo(
    () => PRESET_STATIONS.find((s) => Math.abs(s.frequency - safeFrequency) < 0.06),
    [safeFrequency]
  );

  const isLocked = Boolean(activeWhisper);

  const pulseSwitch = useCallback((id: string) => {
    setPressedSwitch(id);
    if (switchTimerRef.current !== null) {
      window.clearTimeout(switchTimerRef.current);
    }
    switchTimerRef.current = window.setTimeout(() => {
      setPressedSwitch((prev) => (prev === id ? null : prev));
      switchTimerRef.current = null;
    }, 150);
  }, []);

  const triggerThrottledStatic = useCallback((duration = 0.1, gain = 0.07) => {
    const now = Date.now();
    if (now - lastStaticAtRef.current < 90) return;
    lastStaticAtRef.current = now;
    playStaticNoise(duration, gain);
  }, []);

  const tuneTo = useCallback(
    (nextFreq: number, withStatic = true) => {
      const clamped = Math.max(MIN_FREQUENCY, Math.min(MAX_FREQUENCY, nextFreq));
      const rounded = Math.round(clamped * 10) / 10;
      if (rounded !== latestFreqRef.current) {
        if (withStatic) triggerThrottledStatic(0.1, 0.07);
        latestFreqRef.current = rounded;
        onFrequencyChange(rounded);
      }
    },
    [onFrequencyChange, triggerThrottledStatic]
  );

  const handleStepDown = () => {
    playRadioClick();
    tuneTo(safeFrequency - 0.1);
  };

  const handleStepUp = () => {
    playRadioClick();
    tuneTo(safeFrequency + 0.1);
  };

  const handleScan = () => {
    triggerThrottledStatic(0.2, 0.1);
    if (whispers.length === 0) {
      const currentIndex = PRESET_STATIONS.findIndex(
        (s) => Math.abs(s.frequency - safeFrequency) < 0.1
      );
      const nextIndex = (currentIndex + 1) % PRESET_STATIONS.length;
      onFrequencyChange(PRESET_STATIONS[nextIndex].frequency);
      return;
    }

    const sorted = [...whispers]
      .filter((w) => Number.isFinite(Number(w.frequency)))
      .sort((a, b) => Number(a.frequency) - Number(b.frequency));
    const higher = sorted.find((w) => Number(w.frequency) > safeFrequency + 0.05);
    const pick = higher || sorted[0];
    if (pick) {
      onFrequencyChange(Math.round(Number(pick.frequency) * 10) / 10);
      playStationLockChime();
    }
  };

  // Invert exact 5%..95% scale inset so dial tap/drag lands precisely under the pointer
  const tuneFromDialClientX = (clientX: number) => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawRatio = (clientX - rect.left) / rect.width;
    const ratio = Math.max(0, Math.min(1, (rawRatio - 0.05) / 0.9));
    const raw = MIN_FREQUENCY + ratio * (MAX_FREQUENCY - MIN_FREQUENCY);
    tuneTo(raw, true);
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    dialDraggingRef.current = true;
    setIsDraggingKnob(true);
    playRadioClick();
    tuneFromDialClientX(e.clientX);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dialDraggingRef.current) return;
    tuneFromDialClientX(e.clientX);
  };

  const endDialDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (!dialDraggingRef.current) return;
    dialDraggingRef.current = false;
    setIsDraggingKnob(false);
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
  };

  const handleKnobPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    knobDraggingRef.current = true;
    setIsDraggingKnob(true);
    dragStartRef.current = { startX: e.clientX, startFreq: latestFreqRef.current };
    playRadioClick();
  };

  const handleKnobPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!knobDraggingRef.current) return;
    const deltaX = e.clientX - dragStartRef.current.startX;
    const freqDelta = (deltaX / 170) * (MAX_FREQUENCY - MIN_FREQUENCY);
    tuneTo(dragStartRef.current.startFreq + freqDelta, true);
  };

  const endKnobDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (!knobDraggingRef.current) return;
    knobDraggingRef.current = false;
    setIsDraggingKnob(false);
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
  };

  // Non-passive native wheel listener on the rotary tuning knob
  useEffect(() => {
    const el = tuningKnobRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY > 0 ? -0.1 : 0.1;
      tuneTo(latestFreqRef.current + step, false);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [tuneTo]);

  const handleKnobKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      handleStepUp();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      handleStepDown();
    } else if (e.key === "PageUp") {
      e.preventDefault();
      playRadioClick();
      tuneTo(safeFrequency + 1.0);
    } else if (e.key === "PageDown") {
      e.preventDefault();
      playRadioClick();
      tuneTo(safeFrequency - 1.0);
    } else if (e.key === "Home") {
      e.preventDefault();
      playRadioClick();
      tuneTo(MIN_FREQUENCY);
    } else if (e.key === "End") {
      e.preventDefault();
      playRadioClick();
      tuneTo(MAX_FREQUENCY);
    }
  };

  const handleAudioKnobClick = () => {
    playRadioClick();
    onToggleMute?.();
  };

  useEffect(() => {
    const cancelDrag = () => {
      dialDraggingRef.current = false;
      knobDraggingRef.current = false;
      setIsDraggingKnob(false);
    };
    window.addEventListener("blur", cancelDrag);
    return () => {
      window.removeEventListener("blur", cancelDrag);
      if (switchTimerRef.current !== null) {
        window.clearTimeout(switchTimerRef.current);
      }
    };
  }, []);

  const handleSwitchAction = (id: (typeof SWITCH_SLOTS)[number]["id"]) => {
    pulseSwitch(id);
    playRadioClick();
    if (id === "archive") onOpenArchive();
    else if (id === "scan") handleScan();
    else if (id === "record") onOpenRecorder();
    else if (id === "mute") onToggleMute?.();
  };

  return (
    <section
      className={`rr-deck ${className}`}
      aria-label="Whisper FM vintage transistor radio"
      data-playing={isPlaying}
      data-locked={isLocked}
      data-dragging={isDraggingKnob}
    >
      <div className="rr-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/whisper/retro-radio-plate.webp?v=1"
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="sync"
          fetchPriority="high"
          className="rr-plate"
        />

        <div className="rr-speaker-glow" aria-hidden="true" />

        {/* 1. COORDINATE-LOCKED BACKLIT VERNIER ANALOG DIAL */}
        <div
          ref={dialRef}
          className="rr-dial"
          role="slider"
          tabIndex={0}
          aria-label="FM frequency tuning dial"
          aria-valuemin={MIN_FREQUENCY}
          aria-valuemax={MAX_FREQUENCY}
          aria-valuenow={safeFrequency}
          aria-valuetext={`${safeFrequency.toFixed(1)} MHz`}
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={endDialDrag}
          onPointerCancel={endDialDrag}
          onLostPointerCapture={() => endDialDrag()}
          onKeyDown={handleKnobKeyDown}
        >
          <div className="rr-dial-header">
            <span>FM · MHz</span>
            <span className="rr-lock-pill">
              <span className="rr-led" aria-hidden="true" />
              <span>{isLocked ? "LOCK" : "TUNING"}</span>
            </span>
          </div>

          <div className="rr-scale">
            <div className="rr-scale-row" aria-hidden="true">
              {FM_SCALE_MARKS.map((mark) => {
                const pct =
                  5 +
                  ((mark - MIN_FREQUENCY) / (MAX_FREQUENCY - MIN_FREQUENCY)) * 90;
                return (
                  <span
                    key={mark}
                    className="rr-scale-num"
                    style={{ left: `${pct}%` }}
                  >
                    {mark}
                  </span>
                );
              })}
            </div>

            <div className="rr-scale-ticks" aria-hidden="true">
              {whisperMarkers.map((pt) => (
                <span
                  key={pt.freq}
                  className="rr-marker"
                  style={{ left: `${pt.pct}%` }}
                />
              ))}
            </div>

            <div className="rr-scale-am" aria-hidden="true">
              {AM_SCALE_MARKS.map((mark) => (
                <span key={mark}>{mark}</span>
              ))}
            </div>
          </div>

          <div
            className="rr-needle"
            aria-hidden="true"
            style={{ left: `${needlePercent}%` }}
          />
          <div className="rr-dial-glass" aria-hidden="true" />
        </div>

        {/* 2. FOUR TACTILE IVORY BAKELITE PUSH-BUTTON SWITCHES */}
        {SWITCH_SLOTS.map((sw) => {
          const isMute = sw.id === "mute";
          const isRecord = sw.id === "record";
          const isPressed = pressedSwitch === sw.id;
          const active = isMute ? !isMuted : false;
          const ariaLabel =
            sw.id === "archive"
              ? `Open whisper archive (${whispers.length} saved)`
              : sw.id === "scan"
                ? "Scan to next whisper frequency"
                : sw.id === "record"
                  ? "Record a new whisper"
                  : isMuted
                    ? "Unmute radio audio"
                    : "Mute radio audio";

          return (
            <button
              key={sw.id}
              type="button"
              className="rr-switch"
              style={{ left: sw.left, width: sw.width }}
              data-pressed={isPressed}
              data-accent={isRecord ? "record" : undefined}
              data-active={active}
              aria-label={ariaLabel}
              title={ariaLabel}
              onClick={() => handleSwitchAction(sw.id)}
            >
              <span className="rr-switch-dot" aria-hidden="true" />
            </button>
          );
        })}

        <div className="rr-switch-labels" aria-hidden="true">
          <span>ARCH</span>
          <span>SCAN</span>
          <span>REC</span>
          <span>{isMuted ? "MUTE" : "AUD"}</span>
        </div>

        {/* 3. LEFT MACHINED BRUSHED-BRASS ROTARY TUNING KNOB */}
        <div
          ref={tuningKnobRef}
          className="rr-knob-slot"
          style={{ left: "55%" }}
          role="slider"
          tabIndex={0}
          aria-label="Rotary tuning knob"
          aria-valuemin={MIN_FREQUENCY}
          aria-valuemax={MAX_FREQUENCY}
          aria-valuenow={safeFrequency}
          aria-valuetext={`${safeFrequency.toFixed(1)} MHz`}
          title="Drag horizontally, scroll, or use arrow keys to tune"
          onPointerDown={handleKnobPointerDown}
          onPointerMove={handleKnobPointerMove}
          onPointerUp={endKnobDrag}
          onPointerCancel={endKnobDrag}
          onLostPointerCapture={() => endKnobDrag()}
          onKeyDown={handleKnobKeyDown}
        >
          <div className="rr-knob-cap">
            <div
              className="rr-knob-rotor"
              style={{ transform: `rotate(${knobAngle}deg)` }}
            >
              <span className="rr-knob-notch" aria-hidden="true" />
            </div>
          </div>
        </div>
        <span className="rr-knob-legend" style={{ left: "53.75%" }} aria-hidden="true">
          TUNING
        </span>

        {/* 4. RIGHT MACHINED BRUSHED-BRASS AUDIO MUTE KNOB */}
        <button
          type="button"
          className="rr-knob-slot"
          style={{ left: "70%" }}
          aria-label={isMuted ? "Unmute radio audio" : "Mute radio audio"}
          title={isMuted ? "Click to unmute audio" : "Click to mute audio"}
          onClick={handleAudioKnobClick}
        >
          <div className="rr-knob-cap">
            <div
              className="rr-knob-rotor"
              style={{ transform: `rotate(${isMuted ? -130 : 38}deg)` }}
            >
              <span className="rr-knob-notch" aria-hidden="true" />
            </div>
          </div>
        </button>
        <span className="rr-knob-legend" style={{ left: "68.75%" }} aria-hidden="true">
          {isMuted ? "MUTED" : "AUDIO"}
        </span>

        {/* 5. GROUNDED STUDIO TELEMETRY FOOTER */}
        <div className="rr-footer">
          <div className="rr-readout">
            <span className="rr-freq">{safeFrequency.toFixed(1)} MHz</span>
            <span className="rr-station">
              {activeWhisper
                ? activeWhisper.title
                : activePreset
                  ? activePreset.name
                  : "Between stations"}
            </span>
          </div>

          <div className="rr-nudge-group">
            <button
              type="button"
              className="rr-nudge"
              onClick={handleStepDown}
              aria-label="Tune down 0.1 MHz"
              title="Tune down 0.1 MHz"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="rr-nudge"
              onClick={handleStepUp}
              aria-label="Tune up 0.1 MHz"
              title="Tune up 0.1 MHz"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
