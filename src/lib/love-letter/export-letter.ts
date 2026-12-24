/**
 * High-Resolution Handmade Stationery Canvas Exporter for Love Letters.
 * Renders textured cotton paper, hand-drawn ribbon-bow / botanical border,
 * handwritten Caveat ink typography, stickers, and subtle archival mark.
 */

export interface ExportLetterOptions {
  recipientName: string;
  senderName: string;
  content: Array<{ type: string; value?: string; giphy_id?: string; media_url?: string }>;
  envelopeStyle?: string;
  dateStr?: string;
}

function resolveHandwritingFont(): string {
  if (typeof window === "undefined") return '"Caveat", Georgia, serif';
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-caveat")
    .trim();
  return raw ? `${raw}, "Caveat", Georgia, serif` : '"Caveat", Georgia, serif';
}

function drawStationeryFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: string,
  stroke: string
) {
  const pad = 42;
  const inner = 58;
  const midX = width / 2;

  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (style === "classic" || style === "velvet") {
    // Hand-drawn wavy outer border with top-center gap for the tied ribbon bow
    const gapHalf = 92;
    const drawWavySegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      amp: number,
      waves: number
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const steps = Math.max(4, waves * 2);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const prevT = (i - 0.5) / steps;
        const sign = i % 2 === 0 ? 1 : -1;
        const cx = x1 + dx * prevT + nx * amp * sign;
        const cy = y1 + dy * prevT + ny * amp * sign;
        const px = x1 + dx * t;
        const py = y1 + dy * t;
        ctx.quadraticCurveTo(cx, cy, px, py);
      }
      ctx.stroke();
    };

    ctx.lineWidth = 5;
    drawWavySegment(midX - gapHalf, pad, pad, pad, 5, 3);
    drawWavySegment(pad, pad, pad, height - pad, 6, 7);
    drawWavySegment(pad, height - pad, width - pad, height - pad, 6, 5);
    drawWavySegment(width - pad, height - pad, width - pad, pad, 6, 7);
    drawWavySegment(width - pad, pad, midX + gapHalf, pad, 5, 3);

    // Intertwined finer inner wavy line
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.78;
    drawWavySegment(midX - gapHalf + 8, inner, inner, inner, -4, 3);
    drawWavySegment(inner, inner, inner, height - inner, -5, 7);
    drawWavySegment(inner, height - inner, width - inner, height - inner, -5, 5);
    drawWavySegment(width - inner, height - inner, width - inner, inner, -5, 7);
    drawWavySegment(width - inner, inner, midX + gapHalf - 8, inner, -4, 3);
    ctx.globalAlpha = 1;

    // Hand-drawn tied bow centered at top
    const bowY = pad + 6;
    ctx.lineWidth = 5;
    ctx.fillStyle = stroke;
    // Left loop
    ctx.beginPath();
    ctx.moveTo(midX, bowY);
    ctx.bezierCurveTo(midX - 24, bowY - 34, midX - 78, bowY - 36, midX - 80, bowY - 4);
    ctx.bezierCurveTo(midX - 82, bowY + 22, midX - 34, bowY + 20, midX, bowY + 3);
    ctx.stroke();
    // Right loop
    ctx.beginPath();
    ctx.moveTo(midX, bowY);
    ctx.bezierCurveTo(midX + 24, bowY - 34, midX + 78, bowY - 36, midX + 80, bowY - 4);
    ctx.bezierCurveTo(midX + 82, bowY + 22, midX + 34, bowY + 20, midX, bowY + 3);
    ctx.stroke();
    // Hanging ribbon tails
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(midX - 8, bowY + 8);
    ctx.quadraticCurveTo(midX - 28, bowY + 38, midX - 52, bowY + 66);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(midX + 8, bowY + 8);
    ctx.quadraticCurveTo(midX + 28, bowY + 38, midX + 52, bowY + 66);
    ctx.stroke();
    // Knot
    ctx.beginPath();
    ctx.ellipse(midX, bowY + 2, 12, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Vintage Linen or Candlelight crisp double stationery border
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(inner, inner, width - inner * 2, height - inner * 2);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export async function exportLetterToPNG(
  options: ExportLetterOptions,
  filename?: string
): Promise<void> {
  const {
    recipientName,
    senderName,
    content,
    envelopeStyle = "classic",
    dateStr,
  } = options;

  const canvas = document.createElement("canvas");
  const width = 1200;
  let height = 1600;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create the letter image.");
  await document.fonts.ready;

  const HAND_FONT = resolveHandwritingFont();

  type LayoutItem =
    | { type: "text"; value: string; y: number }
    | { type: "image"; image: HTMLImageElement; width: number; height: number; y: number };
  const layout: LayoutItem[] = [];
  let currentY = 330;
  ctx.font = `500 50px ${HAND_FONT}`;
  const maxTextWidth = width - 250;

  for (const block of content) {
    if (block.type === "text" && block.value?.trim()) {
      for (const paragraph of block.value.split("\n")) {
        const words = paragraph.split(/(\s+)/);
        let line = "";
        for (const word of words) {
          if (ctx.measureText(line + word).width <= maxTextWidth) {
            line += word;
          } else if (line.trim()) {
            layout.push({ type: "text", value: line.trimEnd(), y: currentY });
            currentY += 66;
            line = word.trimStart();
          } else {
            for (const ch of Array.from(word)) {
              if (line && ctx.measureText(line + ch).width > maxTextWidth) {
                layout.push({ type: "text", value: line, y: currentY });
                currentY += 66;
                line = "";
              }
              line += ch;
            }
          }
        }
        layout.push({ type: "text", value: line.trimEnd(), y: currentY });
        currentY += 66;
      }
      currentY += 22;
    } else if (block.type === "cat") {
      let url = block.media_url;
      if (block.giphy_id) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(`/api/giphy/resolve?id=${encodeURIComponent(block.giphy_id)}`, {
            signal: controller.signal,
          });
          const data = await response.json();
          if (!response.ok || !data.url) throw new Error("Sticker unavailable");
          url = data.url;
        } catch {
          throw new Error("A sticker could not be loaded. Try exporting again.");
        } finally {
          window.clearTimeout(timer);
        }
      }
      if (!url || !url.startsWith("https://")) {
        throw new Error("This letter contains an unavailable attachment.");
      }
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const timer = window.setTimeout(() => {
          img.src = "";
          reject(new Error("A sticker took too long to load. Please try exporting again."));
        }, 15000);
        img.onload = () => {
          window.clearTimeout(timer);
          resolve(img);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error("A sticker could not be included in the image. Please try again."));
        };
        img.src = url;
      });
      const scale = Math.min(420 / image.naturalWidth, 320 / image.naturalHeight, 1);
      layout.push({
        type: "image",
        image,
        width: image.naturalWidth * scale,
        height: image.naturalHeight * scale,
        y: currentY,
      });
      currentY += image.naturalHeight * scale + 40;
    }
  }

  if (!layout.length) throw new Error("Write a letter or add a sticker before downloading.");
  height = Math.max(1520, Math.ceil(currentY + 340));
  if (height > 30000) {
    throw new Error("This letter is too long to export as one image. Download a shorter version.");
  }
  canvas.height = height;

  // Stationery palette synced with LetterStationerySheet
  let bgColors = ["#F6F0E4", "#EFE6D5", "#E9DEC9"];
  let textColor = "#4A181F";
  let inkMid = "#8A6B5C";
  let borderInk = "#A61C2B";

  if (envelopeStyle === "velvet") {
    bgColors = ["#FFF9FB", "#FFF0F4", "#FCE6EE"];
    textColor = "#4C1A2B";
    inkMid = "#945B71";
    borderInk = "#E8527D";
  } else if (envelopeStyle === "midnight") {
    bgColors = ["#24191D", "#1B1216", "#140D10"];
    textColor = "#F6E9D2";
    inkMid = "rgba(235, 210, 172, 0.72)";
    borderInk = "#DAB57A";
  } else if (envelopeStyle === "kraft") {
    bgColors = ["#F3E9D6", "#ECDEC3", "#E2CFAF"];
    textColor = "#3A2315";
    inkMid = "#7B5D45";
    borderInk = "#8C5432";
  }

  // 1. Handmade Cotton Paper Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, bgColors[0]);
  bgGrad.addColorStop(0.55, bgColors[1]);
  bgGrad.addColorStop(1, bgColors[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle organic paper grain speckles
  ctx.save();
  ctx.fillStyle = envelopeStyle === "midnight" ? "rgba(255,245,230,0.025)" : "rgba(110,80,55,0.035)";
  for (let i = 0; i < 900; i++) {
    const gx = ((i * 7919) % width);
    const gy = ((i * 104729) % height);
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  // 2. Illustrated Stationery Border + Ribbon Bow
  drawStationeryFrame(ctx, width, height, envelopeStyle, borderInk);

  // 3. Handwritten Salutation & Date
  ctx.fillStyle = textColor;
  ctx.textAlign = "left";
  ctx.font = `600 62px ${HAND_FONT}`;
  ctx.fillText(`Dear ${recipientName || "My Love"},`, 125, 236, width - 250);

  const displayDate =
    dateStr ||
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  ctx.fillStyle = inkMid;
  ctx.textAlign = "right";
  ctx.font = "22px Georgia, serif";
  ctx.fillText(displayDate, width - 125, 224);

  // 4. Letter Body + Stickers (organic drop shadow, no sterile box)
  ctx.font = `500 50px ${HAND_FONT}`;
  ctx.fillStyle = textColor;
  ctx.textAlign = "left";
  for (const item of layout) {
    if (item.type === "text") {
      ctx.fillText(item.value, 125, item.y);
    } else {
      ctx.save();
      ctx.shadowColor = "rgba(45, 25, 30, 0.2)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(item.image, (width - item.width) / 2, item.y, item.width, item.height);
      ctx.restore();
    }
  }

  // 5. Handwritten Signature
  const signY = Math.max(currentY + 55, height - 210);
  ctx.font = `600 56px ${HAND_FONT}`;
  ctx.textAlign = "right";
  ctx.fillStyle = textColor;
  ctx.fillText(`With love, ${senderName || "Always Yours"}`, width - 125, signY, width - 250);

  // 6. Quiet archival domain mark
  ctx.font = "600 18px monospace";
  ctx.fillStyle = inkMid;
  ctx.textAlign = "center";
  ctx.fillText("pairfect.site", width / 2, height - 82);

  // 7. Export PNG Download
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) throw new Error("Your browser could not save the letter image.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename || `pairfect-letter-${Date.now()}.png`;
  link.href = url;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}
