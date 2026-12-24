"use client";

import React from "react";

interface NotebookNoteCardProps {
  value: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  senderName?: string;
}

export function NotebookNoteCard({
  value,
  onChange,
  readOnly = false,
  placeholder = "Write a liner note for your favorite person...",
  maxLength = 280,
  className = "",
  senderName,
}: NotebookNoteCardProps) {
  const currentLength = value.length;

  return (
    <div
      className={`relative mx-auto rounded-[24px] bg-[#FFFDF7] border border-[#E6D6BE] shadow-[0_14px_34px_-14px_rgba(92,56,34,0.18)] overflow-hidden transition-all ${className}`}
      style={{
        maxWidth: 460,
        width: "100%",
        minHeight: 268,
      }}
    >
      {/* 4 Binder Punched Holes along left margin */}
      <div className="absolute top-0 bottom-0 left-3 w-5 flex flex-col justify-around py-6 pointer-events-none z-10">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="w-3.5 h-3.5 rounded-full bg-[#EFE4D2] border border-[#D8C6AC] shadow-[inset_0_1px_2px_rgba(92,56,34,0.2)]"
          />
        ))}
      </div>

      {/* Warm Rose Vertical Margin Line */}
      <div className="absolute top-0 bottom-0 left-11 w-px bg-[#E8527D]/30 pointer-events-none z-10" />

      {/* Ruled Lines Background */}
      <div
        className="absolute inset-0 pl-14 pr-5 pt-5 pb-12 pointer-events-none"
        style={{
          backgroundImage:
            "repeating-linear-gradient(transparent, transparent 31px, rgba(232, 82, 125, 0.14) 31px, rgba(232, 82, 125, 0.14) 32px)",
          backgroundPositionY: "22px",
        }}
      />

      {/* Content Area (Clean Roobert, zero cursive) */}
      <div className="relative pl-14 pr-6 pt-5 pb-12 z-20">
        {readOnly ? (
          <div className="min-h-[190px] whitespace-pre-wrap font-sans font-medium text-[16px] text-[#1F1619] leading-[32px] break-words">
            {value || <span className="text-[#9A7E68] italic">No liner note attached.</span>}
            {senderName && (
              <div className="mt-4 text-right font-heading font-bold text-sm text-[#8C5B6E]">
                With love, {senderName}
              </div>
            )}
          </div>
        ) : (
          <textarea
            value={value}
            onChange={(e) => {
              if (e.target.value.length <= maxLength) {
                onChange?.(e.target.value);
              }
            }}
            placeholder={placeholder}
            rows={6}
            maxLength={maxLength}
            className="w-full bg-transparent resize-none border-none outline-none font-sans font-medium text-[16px] text-[#1F1619] placeholder:text-[#9A7E68]/80 leading-[32px] focus:ring-0 p-0"
            style={{ lineHeight: "32px" }}
          />
        )}
      </div>

      {/* Card Footer */}
      <div className="absolute bottom-3 right-5 z-20 flex items-center gap-3">
        {!readOnly && (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              currentLength >= maxLength ? "text-[#D13D68] font-bold" : "text-[#8C6D56]"
            }`}
          >
            {currentLength} / {maxLength}
          </span>
        )}
        <span className="font-mono text-[10px] text-[#9A7E68] uppercase tracking-wider">
          LINER NOTE
        </span>
      </div>
    </div>
  );
}
