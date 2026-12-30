"use client";

import { useCallback, useState } from "react";

import { imageFrom, usePrint } from "./print";
import styles from "./studio.module.css";

type Kind = "bouquet" | "love-letter";
const paper = [
  { name: "Cotton", color: "#fffaf1", ink: "#aa3252" },
  { name: "Petal", color: "#ffe6ed", ink: "#9e2946" },
  { name: "Sky", color: "#e6f2fc", ink: "#23547a" },
] as const;
const flowers = ["Peony", "Daisy", "Rose", "Sunflower", "Lily", "Tulip"];

// Cache only public artwork, never messages or rendered cards.
const art = new Map<string, Promise<HTMLImageElement>>();
function asset(path: string) {
  const cached = art.get(path);
  if (cached) return cached;

  const pending = imageFrom(path).catch(error => { art.delete(path); throw error; });
  art.set(path, pending);
  return pending;
}

type Drawing = CanvasRenderingContext2D;
function layer(ctx: Drawing, image: HTMLImageElement, x: number, y: number, width: number, angle = 0) {
  const height = width * image.naturalHeight / image.naturalWidth;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

const placement = [
  [511, 211, 226, -0.25, 0], [302, 320, 236, -0.45, 1], [758, 332, 262, 0.48, 2],
  [576, 418, 300, 0.17, 0], [338, 528, 255, -0.21, 2], [709, 565, 226, 0.5, 1], [493, 596, 249, 0.32, 0],
];
async function drawFlowers(ctx: Drawing, selection: string[]) {
  const [bow, ...blooms] = await Promise.all([
    asset("/rituals/twine-bow.webp"),
    ...selection.map(name => asset(`/keepsakes/botanical/${name.toLowerCase()}.webp`)),
  ]);
  ctx.save();
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  placement.forEach(([x, y], i) => {
    ctx.strokeStyle = ["#617046", "#788457", "#475b36"][i % 3];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(525, 768, 567 - i * 10, 921 - i * 5);
    ctx.stroke();
  });
  ctx.shadowColor = "rgba(55, 23, 25, .23)";
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 8;
  placement.forEach(([x, y, size, angle, index]) => layer(ctx, blooms[index % blooms.length], x, y, size, angle));
  layer(ctx, bow, 540, 785, 275, -0.09);
  ctx.restore();
}

function linesFor(ctx: Drawing, message: string, width: number) {
  const rows: string[] = [];
  for (const p of message.split("\n")) {
    let line = "";
    for (const word of p.split(/(\s+)/u)) {
      if (ctx.measureText(line + word).width > width && line) {
        rows.push(line.trimEnd());
        line = "";
      }
      for (const c of word) {
        if (ctx.measureText(line + c).width > width) {
          rows.push(line);
          line = "";
        }
        if (line || c.trim()) line += c;
      }
    }
    rows.push(line);
  }
  return rows;
}

export async function drawCard(kind: Kind, selection: string[], stock: number, to: string, from: string, message: string) {
  const bouquet = kind === "bouquet";
  const [texture] = await Promise.all([asset("/cotton-fibers.png"), document.fonts.ready]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  const { color, ink } = paper[stock];
  const font = getComputedStyle(document.body).fontFamily;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = ctx.createPattern(texture, "repeat") ?? color;
  ctx.globalAlpha = 0.52;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ink + "42";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 1008, 1278);
  if (bouquet) {
    await drawFlowers(ctx, selection);
    ctx.textAlign = "center";
  } else {
    const [seal, sprig] = await Promise.all([asset("/rituals/rose-wax.webp"), asset("/rituals/dried-sprig.webp")]);
    layer(ctx, sprig, 835, 1080, 228, 0.38);
    layer(ctx, seal, 810, 1120, 182, -0.15);
  }
  ctx.fillStyle = ink;
  ctx.font = `bold ${bouquet ? 57 : 69}px ${font}`;
  ctx.fillText(to ? (bouquet ? `For ${to}` : `Dear ${to},`) : (bouquet ? "For you" : "My love,"), bouquet ? 540 : 96, bouquet ? 985 : 176, 875);
  ctx.fillStyle = "#36262a";
  let size = bouquet ? 43 : 54;
  let rows: string[];
  do {
    ctx.font = `${size}px ${font}`;
    rows = linesFor(ctx, message, 882);
    if (bouquet ? (rows.length - 1) * size * 1.4 <= 120 : rows.length * size * 1.4 <= 570) break;
    size -= 1;
  } while (size > 14);
  const firstBaseline = bouquet ? 1048 : 290;
  const leading = size * 1.4;
  rows.forEach((line, i) => {
    if (line) ctx.fillText(line, bouquet ? 540 : 96, firstBaseline + i * leading, 882);
  });
  if (from) {
    ctx.fillStyle = ink;
    ctx.font = `bold ${bouquet ? 38 : 47}px ${font}`;
    // Reserve the same signature gap after the last line, including automatic wraps.
    const lastBaseline = firstBaseline + (rows.length - 1) * leading;
    const signature = bouquet ? (message ? lastBaseline + 64 : firstBaseline) : 1068;
    ctx.fillText(`Love, ${from}`, bouquet ? 540 : 96, signature, bouquet ? 870 : 525);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `bold 26px ${font}`;
  ctx.fillText("pairfect.site", 540, 1281);
  return canvas;
}

export function CardMaker({ kind }: { kind: Kind }) {
  const bouquet = kind === "bouquet";
  const [selection, setSelection] = useState(["Peony", "Daisy", "Rose"]);
  const [stock, setStock] = useState(0);
  const [to, setTo] = useState("");
  const [from, setFrom] = useState("");
  const [hideNames, setHideNames] = useState(false);
  const [message, setMessage] = useState("");
  const max = bouquet ? 80 : 360;
  const maxRows = bouquet ? 3 : 10;
  const tooTall = message.trim().split("\n").length > maxRows;
  const placeholder = "I still think about the night we stayed up talking until the birds started singing.";
  const render = useCallback(() => drawCard(
    kind, selection, stock, hideNames ? "" : to.trim(), hideNames ? "" : from.trim(),
    tooTall ? "" : message.trim() || (bouquet ? "" : placeholder),
  ), [kind, bouquet, selection, stock, to, from, hideNames, message, tooTall]);
  const { preview, actions } = usePrint(render, kind, !tooTall && (bouquet || !!message.trim()));

  return (
    <>
      <div className={styles.stage}>
        <canvas className={styles.card} ref={preview} width={1080} height={1350} role="img"
          aria-label={bouquet ? `Bouquet with ${selection.join(", ")}` : message.trim() ? "Your love letter preview" : "Sample letter preview"} />
        {!bouquet && !message.trim() && <p className={styles.caption}>Sample letter</p>}
      </div>
      <div className={styles.controls}>
        {bouquet && <fieldset>
          <legend>Flowers <span>Choose up to three</span></legend>
          <div className={styles.choices}>
            {flowers.map(name => {
              const active = selection.includes(name);
              return (
                <button key={name} aria-pressed={active}
                  aria-disabled={active && selection.length === 1}
                  onClick={() => {
                    if (active && selection.length === 1) return;
                    setSelection(active ? selection.filter(item => item !== name) : [...selection.slice(-2), name]);
                  }}>{name}</button>
              );
            })}
          </div>
        </fieldset>}
        <fieldset>
          <legend>Paper</legend>
          <div className={styles.choices}>
            {paper.map(({ name, color }, i) => (
              <button key={name} aria-pressed={stock === i} onClick={() => setStock(i)}>
                <i style={{ background: color }} />{name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className={styles.names}>
          <label>To<input maxLength={24} placeholder="Their name" value={to} onChange={e => setTo(e.target.value)} /></label>
          <label>From<input maxLength={24} placeholder="Your name" value={from} onChange={e => setFrom(e.target.value)} /></label>
        </div>
        <label>
          {bouquet ? "Gift note (optional)" : "Your letter"}<span>{message.length}/{max}</span>
          <textarea rows={bouquet ? 2 : 5} maxLength={max} value={message} onChange={e => setMessage(e.target.value)}
            aria-invalid={tooTall} placeholder={bouquet ? "Just because it’s Tuesday." : placeholder} />
        </label>
        {tooTall && <p role="alert" className={styles.error}>Use up to {maxRows} paragraphs so your note fits on the card.</p>}
        {!bouquet && !message.trim() && (
          <p className={styles.hint} role="status">Write your own letter to enable Download PNG. The sample won’t be saved.</p>
        )}
        {(to.trim() || from.trim()) && (
          <div>
            <label className={styles.privacy}>
              <input type="checkbox" checked={hideNames} onChange={e => setHideNames(e.target.checked)} />
              Hide names on the image
            </label>
            {hideNames && <p className={styles.hint}>To and From are hidden. Check the message for any other names.</p>}
          </div>
        )}
        {actions}
      </div>
    </>
  );
}
