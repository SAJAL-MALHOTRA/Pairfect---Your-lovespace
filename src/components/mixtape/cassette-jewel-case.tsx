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

  const trimmedNote = peekingNote?.trim();

  return (
    <div
      className={`relative mx-auto select-none ${trimmedNote ? "mt-10" : ""} ${className}`}
      style={{ maxWidth: 468, width: "100%" }}
    >
      {/* Peeking Cotton-Paper Liner Note tucked inside upper jewel-case pocket */}
      {trimmedNote && onPeekingNoteClick && (
        <button
          type="button"
          onClick={onPeekingNoteClick}
          className="w-[calc(100%-2.5rem)] text-left absolute -top-10 left-5 right-5 h-14 rounded-t-[6px] bg-[#FAF6EC] border-t border-l border-r border-[#D6C5AA] shadow-[0_-4px_12px_-6px_rgba(40,26,18,0.18)] px-4 pt-2.5 overflow-hidden cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-[#24141E]"
          style={{
            backgroundImage:
              "url('/cotton-fibers.png'), repeating-linear-gradient(transparent, transparent 18px, rgba(140, 109, 86, 0.16) 18px, rgba(140, 109, 86, 0.16) 19px)",
            backgroundSize: "180px 180px, 100% 100%",
          }}
          title="Read liner note"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-sans font-medium text-xs text-[#24141E] truncate">
              &ldquo;{trimmedNote}&rdquo;
            </p>
            <span className="text-[10px] font-mono uppercase tracking-[0.1em] font-semibold text-[#7A384D] shrink-0">
              Open note
            </span>
          </div>
        </button>
      )}

      {/* Injection-Molded Clear Acrylic Jewel Case Shell (precision corners, molded hinge ribs, real bevel refraction) */}
      <div
        className="relative rounded-[10px] p-2.5 pl-4 border border-[#CFC6BC]"
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.92) 0%, rgba(246,241,236,0.88) 52%, rgba(235,228,220,0.92) 100%)",
          boxShadow:
            "0 22px 44px -18px rgba(38, 22, 16, 0.28), 0 2px 6px rgba(38, 22, 16, 0.08), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 2px rgba(130, 114, 98, 0.28)",
        }}
      >
        {/* Left Molded Acrylic Spine Hinge Channel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-0 w-3.5 rounded-l-[9px] border-r border-[#C9BEB2]/80"
          style={{
            background:
              "repeating-linear-gradient(180deg, rgba(120,104,90,0.08) 0px, rgba(120,104,90,0.08) 2px, rgba(255,255,255,0.5) 2px, rgba(255,255,255,0.5) 5px)",
          }}
        />
        {/* Specular acrylic top-right edge glint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[9px]"
          style={{
            background:
              "linear-gradient(128deg, rgba(255,255,255,0.45) 0%, transparent 26%, transparent 78%, rgba(255,255,255,0.22) 100%)",
          }}
        />

        {/* Printed Archival Cotton-Stock J-Card Insert */}
        <div
          className="relative rounded-[4px] overflow-hidden bg-[#FCF9F2] border border-[#D8C9B2] shadow-[inset_0_1px_3px_rgba(40,26,18,0.08)] flex flex-col"
          style={{
            backgroundImage: "url('/cotton-fibers.png')",
            backgroundSize: "220px 220px",
          }}
        >
          {/* J-Card Color-Coded Index Spine */}
          <div
            className="h-5 w-full border-b border-black/12 flex items-center px-3.5"
            style={{ backgroundColor: pattern.labelBg }}
          >
            <div
              className="w-full flex items-center justify-between text-[8.5px] font-mono tracking-[0.14em] uppercase font-semibold"
              style={{ color: pattern.textColor, opacity: 0.9 }}
            >
              <span>PAIRFECT STEREO · TYPE I</span>
              <span>{pattern.name}</span>
            </div>
          </div>

          {/* J-Card Printed Title Plate */}
          <div className="px-4 pt-3.5 pb-3 border-b border-[#E3D5C0] bg-[#F7F1E5]/90">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-[4px] bg-[#1E191B] text-[#FAF5EC] flex items-center justify-center font-mono font-bold text-xs shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                  {activeSide}
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-[15px] font-bold tracking-[-0.015em] text-[#1E1418] truncate">
                    {title || "Our Mixtape"}
                  </h3>
                  {recipientName && (
                    <p className="text-[11.5px] text-[#6B5446] font-medium truncate">
                      For <span className="text-[#1E1418] font-semibold">{recipientName}</span>
                    </p>
                  )}
                </div>
              </div>

              <span className="text-[10.5px] font-mono font-semibold text-[#7A6352] tabular-nums shrink-0">
                {songs.length} / {MAX_TRACKS}
              </span>
            </div>
          </div>

          {/* Ruled Index Tracklist Lines */}
          <div className="px-4 py-1.5 divide-y divide-[#E7DAC5] bg-[#FCF9F2]/92">
            {slots.map((song, idx) => {
              const isSelected = activeSongIndex === idx;
              const slotLabel = idx < 3 ? `A${idx + 1}` : `B${idx - 2}`;

              return (
                <button
                  type="button"
                  key={idx}
                  disabled={!song || !onSelectSong}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => song && onSelectSong?.(idx)}
                  className={`w-full text-left relative py-2.5 flex items-center justify-between gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-[#9E213C] ${
                    song && onSelectSong
                      ? "cursor-pointer hover:bg-[#F5EDE0]/85 px-1.5 rounded-[4px]"
                      : "cursor-default px-1.5"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`font-mono text-[10.5px] font-bold w-5 shrink-0 ${
                        isSelected ? "text-[#9B233E]" : "text-[#9B8571]"
                      }`}
                    >
                      {slotLabel}
                    </span>

                    {song ? (
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <span
                            className={`font-heading text-[13.5px] font-bold truncate transition-colors ${
                              isSelected ? "text-[#8F1D37]" : "text-[#1E1418]"
                            }`}
                          >
                            {song.title}
                          </span>
                          {song.artist && song.artist.trim().toLowerCase() !== "unknown artist" && (
                            <span className="text-[11.5px] font-sans text-[#6B5446] truncate shrink-0 max-w-[42%]">
                              · {song.artist}
                            </span>
                          )}
                        </div>
                        {song.dedication && (
                          <p className="text-[11px] font-sans text-[#836C5B] truncate mt-0.5">
                            &ldquo;{song.dedication}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11.5px] font-mono uppercase tracking-[0.06em] text-[#B8A593]">
                        Open slot
                      </span>
                    )}
                  </div>

                  {isSelected && song && (
                    <span className="inline-flex items-center gap-1.5 text-[9.5px] font-mono uppercase tracking-[0.12em] font-bold text-[#8F1D37] shrink-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isPlaying ? "bg-[#C82849]" : "bg-[#8F1D37]/65"
                        }`}
                      />
                      <span>{isPlaying ? "PLAY" : "CUED"}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* J-Card Bottom Fold Legend */}
          <div className="px-4 py-2 bg-[#F5EFE3] border-t border-[#E3D5C0] flex items-center justify-between text-[9px] font-mono tracking-[0.12em] uppercase text-[#7E6756]">
            <span>PAIRFECT CASSETTE</span>
            <span>SIDE A (1–3) · SIDE B (4–6)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
