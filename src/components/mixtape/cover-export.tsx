"use client";

import { useCallback, useState } from "react";
import { imageFrom, usePrint } from "@/components/public-tools/print";
import styles from "@/components/public-tools/studio.module.css";
import type { CassettePatternConfig } from "./cassette-patterns";

type CoverProps = {
  title: string;
  recipient: string;
  pattern: CassettePatternConfig;
  tracks: number;
};

export async function drawCover({ title, recipient, pattern, tracks }: CoverProps) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cannot draw cover");
  const tape = await imageFrom("/keepsakes/cassette.webp");
  await document.fonts.ready;
  ctx.fillStyle = pattern.labelBg;
  ctx.fillRect(0, 0, 1200, 1500);
  ctx.fillStyle = pattern.textColor;
  const family = getComputedStyle(document.body).fontFamily;
  const label = (value: string, y: number, size: number, weight = 700) => {
    ctx.font = `${weight} ${size}px ${family}`;
    ctx.fillText(value, 88, y, 1024);
  };
  label("A MIXTAPE FOR YOU", 130, 32);
  const words = title.trim() || "Just the two of us";
  // Fit long labels on two lines without breaking a grapheme cluster.
  ctx.font = `700 86px ${family}`;
  if (ctx.measureText(words).width <= 1024) {
    label(words, 312, 86);
  } else {
    const parts = Array.from(new Intl.Segmenter().segment(words), item => item.segment);
    const mid = Math.floor(parts.length / 2);
    const split = parts.reduce((best, ch, idx) =>
      ch === " " && Math.abs(idx - mid) < Math.abs(best - mid) ? idx : best, 0) || mid;
    label(parts.slice(0, split).join("").trim(), 265, 76);
    label(parts.slice(split).join("").trim(), 355, 76);
  }
  ctx.drawImage(tape, 18, 195, 1164, 1164);
  label(recipient.trim() ? `For ${recipient.trim()}` : pattern.name, 1230, 50, 600);
  label("pairfect.site", 1412, 34);
  ctx.textAlign = "right";
  ctx.fillText(`${tracks} ${tracks === 1 ? "track" : "tracks"}`, 1112, 1412);
  return canvas;
}

function CoverPreview({ title, recipient, pattern, tracks }: CoverProps) {
  const [hideNames, setHideNames] = useState(true);
  const [showTitle, setShowTitle] = useState(false);
  const draw = useCallback(() => drawCover({
    title: showTitle ? title : "",
    recipient: hideNames ? "" : recipient,
    pattern, tracks,
  }), [title, recipient, pattern, tracks, hideNames, showTitle]);
  const { preview, actions } = usePrint(draw, "mixtape", true);
  return (
    <div className={styles.controls}>
      <canvas ref={preview} aria-label="Mixtape cover preview" className="mx-auto max-h-96 max-w-full object-contain" />
      <p className="text-sm">The image leaves out your liner note, songs and private link.</p>
      {recipient.trim() && <label className={styles.privacy}>
        <input type="checkbox" checked={hideNames} onChange={e => setHideNames(e.target.checked)} />
        Hide names
      </label>}
      {title.trim() && <label className={styles.privacy}>
        <input type="checkbox" checked={showTitle} onChange={e => setShowTitle(e.target.checked)} />
        Show original title (may contain names)
      </label>}
      {actions}
    </div>
  );
}

export function CoverExport(props: CoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mx-auto max-w-[460px] border-t border-[var(--hairline)] py-3"
      onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer py-3 text-center font-bold text-[var(--action)]">
        Download a cover or Story
      </summary>
      {open && <CoverPreview {...props} />}
    </details>
  );
}
