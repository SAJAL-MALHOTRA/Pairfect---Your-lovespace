"use client";

import React from "react";
import { CASSETTE_PATTERNS } from "./cassette-patterns";

export interface CassetteSongItem {
  id?: string;
  title: string;
  artist?: string;
  duration?: string;
  youtube_url?: string;
  dedication?: string;
}

interface CassetteJewelCaseProps {
  patternId?: string;
  title?: string;
  recipientName?: string;
  songs: CassetteSongItem[];
  activeSongIndex?: number;
  isPlaying?: boolean;
  onSelectSong?: (index: number) => void;
  peekingNote?: string;
  onPeekingNoteClick?: () => void;
  className?: string;
}

const MAX_TRACKS = 6;

export function CassetteJewelCase({
  patternId = "clover",
  title = "Our Mixtape",
  recipientName,
  songs = [],
  activeSongIndex,
  isPlaying = false,
  onSelectSong,
  peekingNote,
  onPeekingNoteClick,
  className = "",
}: CassetteJewelCaseProps) {
  const pattern = CASSETTE_PATTERNS.find((p) => p.id === patternId) || CASSETTE_PATTERNS[0];
  const visibleCount = Math.max(4, Math.min(MAX_TRACKS, songs.length > 4 ? MAX_TRACKS : 4));
  const slots = Array.from({ length: visibleCount }, (_, i) => songs[i] || null);
  const activeSide = activeSongIndex !== undefined && activeSongIndex >= 3 ? "B" : "A";

  return (
    <div className={`relative mx-auto select-none ${className}`} style={{ maxWidth: 460, width: "100%" }}>
      {/* Peeking Liner Note tucked cleanly behind top of case */}
      {peekingNote && (
        <button
          type="button"
          onClick={onPeekingNoteClick}
          className="w-[calc(100%-3rem)] text-left absolute -top-11 left-6 right-6 h-16 rounded-t-2xl bg-[#FFFDF7] border-t border-l border-r border-[#E6D6BE] shadow-sm px-4 pt-2.5 overflow-hidden cursor-pointer transition-transform hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-[#E8527D]"
          style={{
            backgroundImage: "repeating-linear-gradient(transparent, transparent 19px, rgba(232, 82, 125, 0.14) 19px, rgba(232, 82, 125, 0.14) 20px)",
          }}
          title="Read liner note"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-sans font-medium text-xs text-[#24141E] truncate">
              &ldquo;{peekingNote}&rdquo;
            </p>
            <span className="text-[10px] font-semibold text-[#C93563] shrink-0">Read note</span>
          </div>
        </button>
      )}

      {/* Clear Acrylic Jewel Case Outer Shell */}
      <div className="relative rounded-[24px] p-3 bg-gradient-to-br from-white/90 via-[#FFF8FA]/75 to-white/60 backdrop-blur-md border border-[#F5CAD6] shadow-[0_20px_46px_-18px_rgba(92,56,34,0.22),inset_0_2px_8px_rgba(255,255,255,0.9)]">
        <div className="absolute top-0 bottom-0 left-0 w-2.5 rounded-l-[22px] bg-gradient-to-r from-white/90 via-white/35 to-transparent pointer-events-none" />
        <div className="absolute top-0 bottom-0 right-0 w-2 rounded-r-[22px] bg-gradient-to-l from-white/70 to-transparent pointer-events-none" />

        {/* J-Card Paper Insert */}
        <div className="relative rounded-2xl overflow-hidden bg-[#FFFDF9] border border-[#E6D6BE] shadow-inner flex flex-col">
          {/* J-Card Spine Accent */}
          <div
            className="h-5 w-full border-b border-black/10 flex items-center px-4"
            style={{ backgroundColor: pattern.labelBg }}
          >
            <div
              className="w-full flex items-center justify-between text-[9px] font-mono tracking-wider uppercase font-semibold"
              style={{ color: pattern.textColor, opacity: 0.85 }}
            >
              <span>PAIRFECT STEREO · TYPE I</span>
              <span>{pattern.name}</span>
            </div>
          </div>

          {/* J-Card Header */}
          <div className="px-5 pt-4 pb-3 border-b border-[#EFE3D0] bg-[#FAF6EE]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#24141E] text-white flex items-center justify-center font-heading font-bold text-xs shadow-xs shrink-0">
                  {activeSide}
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-base font-bold tracking-tight text-[#24141E] truncate">
                    {title || "Our Mixtape"}
                  </h3>
                  {recipientName && (
                    <p className="text-xs text-[#6E495B] font-medium truncate">
                      Made for <span className="text-[#24141E] font-semibold">{recipientName}</span>
                    </p>
                  )}
                </div>
              </div>

              <span className="text-[11px] font-mono font-semibold text-[#8C6D56] tabular-nums shrink-0">
                {songs.length} / {MAX_TRACKS}
              </span>
            </div>
          </div>

          {/* Ruled Tracklist Lines (Pure Roobert, Pairfect Rose active indicator) */}
          <div className="px-5 py-2 divide-y divide-[#EFE3D0]/85 bg-[#FFFDF9]">
            {slots.map((song, idx) => {
              const isSelected = activeSongIndex === idx;
              const slotLabel = idx < 3 ? `A${idx + 1}` : `B${idx - 2}`;

              return (
                <button
                  type="button"
                  key={idx}
                  disabled={!song || !onSelectSong}
                  onClick={() => song && onSelectSong?.(idx)}
                  className={`w-full text-left relative py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    song && onSelectSong
                      ? "cursor-pointer hover:bg-[#FFF6F9] -mx-2 px-2 rounded-xl"
                      : "cursor-default"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`font-mono text-[11px] font-bold w-6 shrink-0 ${
                        isSelected ? "text-[#E8527D]" : "text-[#A88E78]"
                      }`}
                    >
                      {slotLabel}
                    </span>

                    {song ? (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span
                            className={`font-heading text-sm font-bold truncate transition-colors ${
                              isSelected ? "text-[#C93563]" : "text-[#24141E]"
                            }`}
                          >
                            {song.title}
                          </span>
                          {song.artist && song.artist.trim().toLowerCase() !== "unknown artist" && (
                            <span className="text-xs font-sans text-[#6E495B] truncate shrink-0 max-w-[40%]">
                              · {song.artist}
                            </span>
                          )}
                        </div>
                        {song.dedication && (
                          <p className="text-[11.5px] font-sans text-[#8C6D56] truncate mt-0.5">
                            &ldquo;{song.dedication}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-sans text-[#B8A492]">
                        Open track slot
                      </span>
                    )}
                  </div>

                  {isSelected && song && (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#C93563] bg-[#FFF0F5] border border-[#F5CAD6] px-2 py-0.5 rounded-full shrink-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full bg-[#E8527D] ${
                          isPlaying ? "animate-pulse" : ""
                        }`}
                      />
                      <span>{isPlaying ? "Playing" : "Ready"}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* J-Card Bottom Fold Accent */}
          <div className="px-5 py-2 bg-[#FAF5EC] border-t border-[#EFE3D0] flex items-center justify-between text-[10px] font-mono text-[#8C6D56]">
            <span>PAIRFECT CASSETTE</span>
            <span>SIDE A (1–3) · SIDE B (4–6)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
