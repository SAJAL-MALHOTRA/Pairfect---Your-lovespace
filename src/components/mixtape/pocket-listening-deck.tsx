"use client";

import * as React from "react";
import "./pocket-listening-deck.css";

export interface PocketListeningDeckProps {
  tapeTitle: string;
  trackTitle: string;
  trackArtist?: string;
  trackDedication?: string;
  thumbnailUrl?: string | null;
  side: "A" | "B";
  trackSlotLabel: string;
  isPlaying: boolean;
  selfName: string;
  partnerName: string;
  partnerListening?: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const TINTS = [
  { name: "Amber LCD", color: "#ffad3c" },
  { name: "Oxblood Rose", color: "#f59baa" },
  { name: "Warm Paper", color: "#f4deb1" },
] as const;

// The pre-rendered studio hardware plate is 480 × 600 in design units.
// Only static hardware geometry, studio lighting, and earbud cables are baked in;
// all live interactive displays, vinyl rotation, and mechanical keys map onto exact coordinates.
function plateBox(
  x: number,
  y: number,
  width: number,
  height: number
): React.CSSProperties {
  return {
    position: "absolute",
    left: `${x / 4.8}%`,
    top: `${y / 6}%`,
    width: `${width / 4.8}%`,
    height: `${height / 6}%`,
  };
}

function RecordLabel({
  url,
  side,
}: {
  url?: string | null;
  side: "A" | "B";
}) {
  const [failed, setFailed] = React.useState(false);

  return (
    <div className="pld-label">
      {url && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <b>{side}</b>
      )}
    </div>
  );
}

const KEY_MARKS = {
  previous: "M3 5h3v14H3z M20 5v14L7 12z",
  next: "M18 5h3v14h-3z M4 5v14l13-7z",
  play: "M6 3.5 20 12 6 20.5z",
  pause: "M5 4h5v16H5z M14 4h5v16h-5z",
} as const;

const KEY_GEOMETRY = {
  previous: [128, 68, "Previous track"],
  next: [284, 68, "Next track"],
  play: [200, 80, "Play song"],
  pause: [200, 80, "Pause song"],
} as const;

function HardwareKey({
  action,
  onClick,
}: {
  action: keyof typeof KEY_MARKS;
  onClick: () => void;
}) {
  const [x, width, label] = KEY_GEOMETRY[action];

  return (
    <button
      type="button"
      aria-label={label}
      className="pld-key"
      style={plateBox(x, 426, width, 44)}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d={KEY_MARKS[action]} />
      </svg>
    </button>
  );
}

/**
 * Photorealistic studio-plate Y2K pocket music player:
 * Uses a high-fidelity rendered matte-anodized hardware + wired earbuds plate
 * with coordinate-locked interactive amber LCD, spinning vinyl rotor, tactile
 * physical push keys, and shared L/R partner listening status.
 */
export function PocketListeningDeck({
  tapeTitle,
  trackTitle,
  trackArtist,
  trackDedication,
  thumbnailUrl,
  side,
  trackSlotLabel,
  isPlaying,
  selfName,
  partnerName,
  partnerListening = false,
  onTogglePlay,
  onPrev,
  onNext,
}: PocketListeningDeckProps) {
  const [tint, setTint] = React.useState(0);
  const detailsRef = React.useRef<HTMLDialogElement>(null);

  const title = trackTitle.trim() || tapeTitle.trim() || "Untitled";
  const artist = trackArtist?.trim().replace(/^unknown artist$/i, "") || "";
  const dedication = trackDedication?.trim() || "";
  const headline = dedication || title;
  const credit =
    dedication && dedication !== title
      ? [title, artist].filter(Boolean).join(" · ")
      : artist;
  const status = isPlaying ? "Play" : "Paused";

  const cleanSlot = trackSlotLabel.trim();
  const statusLabel = cleanSlot
    ? /^side\s+[ab]\b/i.test(cleanSlot)
      ? cleanSlot
      : `Side ${side} · ${cleanSlot}`
    : `Side ${side}`;

  return (
    <section
      className="pld-deck"
      aria-label={tapeTitle || "Pocket player"}
      data-playing={isPlaying}
      style={{ "--pld-light": TINTS[tint].color } as React.CSSProperties}
    >
      <div className="pld-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/mixtape/pocket-deck-plate.webp?v=1"
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="sync"
          fetchPriority="high"
          className="pld-plate"
        />

        {/* Flush Backlit LCD Display (opens native track details dialog on click) */}
        <button
          type="button"
          className="pld-screen"
          style={plateBox(128, 89, 224, 124)}
          onClick={() => {
            const dialog = detailsRef.current;
            if (dialog && !dialog.open) dialog.showModal();
          }}
          aria-haspopup="dialog"
          aria-label={`View track details for ${title}`}
          title="View track details"
        >
          <span className="pld-status">
            <span className="pld-cut">{statusLabel}</span>
            <span className="pld-state">
              <span className="pld-level" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
              {status}
            </span>
          </span>

          <span className="pld-song">
            <span
              className="pld-title"
              dir="auto"
              style={{
                fontSize:
                  headline.length > 30
                    ? "3.65cqw"
                    : headline.length > 14
                      ? "4.35cqw"
                      : "5.55cqw",
              }}
            >
              {headline}
            </span>
            {credit && (
              <span className="pld-artist pld-cut" dir="auto">
                {credit}
              </span>
            )}
          </span>
        </button>
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {status}: {title}
          {artist ? ` by ${artist}` : ""}
        </span>

        {/* Chassis-engraved tape title */}
        <span
          className="pld-engraving pld-cut"
          style={plateBox(164, 224, 152, 18)}
        >
          {tapeTitle}
        </span>

        {/* Recessed spinning vinyl/album rotor */}
        <div
          className="pld-record"
          aria-hidden="true"
          style={plateBox(166, 256, 148, 148)}
        >
          <div className="pld-rotor">
            <RecordLabel
              key={thumbnailUrl || ""}
              url={thumbnailUrl?.trim()}
              side={side}
            />
          </div>
          <div className="pld-pin" />
        </div>

        {/* Tactile molded hardware transport keys */}
        <HardwareKey action="previous" onClick={onPrev} />
        <HardwareKey
          action={isPlaying ? "pause" : "play"}
          onClick={onTogglePlay}
        />
        <HardwareKey action="next" onClick={onNext} />

        {/* Shared L/R channel status + LCD backlight tint selector */}
        <div className="pld-bottom">
          <div className="pld-people" role="status">
            <span className="pld-channel">L</span>
            <span className="pld-cut" title={selfName}>
              {selfName}
            </span>
            <span className="pld-channel">R</span>
            <span className="pld-cut" title={partnerName}>
              {partnerName}
            </span>
            {partnerListening && (
              <span
                className="pld-live"
                title={`${partnerName} is listening`}
              >
                Listening
              </span>
            )}
          </div>

          <div
            className="pld-colors"
            role="group"
            aria-label="LCD backlight tint"
          >
            {TINTS.map(({ name, color }, index) => (
              <button
                type="button"
                aria-label={name}
                aria-pressed={tint === index}
                title={name}
                key={name}
                onClick={() => setTint(index)}
              >
                <span style={{ backgroundColor: color }} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Native track & dedication details sheet */}
      <dialog
        className="pld-details"
        ref={detailsRef}
        aria-label="Track details"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            detailsRef.current?.close();
          }
        }}
      >
        <div>
          <small>
            {tapeTitle} · {statusLabel}
          </small>
          <h2 dir="auto">{title}</h2>
          {artist && <p dir="auto">{artist}</p>}
          {dedication && <blockquote dir="auto">{dedication}</blockquote>}
          <button type="button" onClick={() => detailsRef.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </section>
  );
}
