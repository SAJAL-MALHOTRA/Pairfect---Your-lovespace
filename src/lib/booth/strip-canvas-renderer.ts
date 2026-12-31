export type StripStyleKey =
  | "strawberry_cafe"
  | "lilac_film"
  | "doodle_beans"
  | "blush_gingham"
  | "classic"
  | "retro_film";

export interface StripStyleOption {
  key: StripStyleKey;
  label: string;
  shortLabel: string;
  swatchBg: string;
  swatchAccent: string;
  swatchBorder: string;
}

export const STRIP_STYLE_OPTIONS: StripStyleOption[] = [
  {
    key: "strawberry_cafe",
    label: "Berry Café",
    shortLabel: "Berry Café",
    swatchBg: "#FFF5F7",
    swatchAccent: "#FF6F96",
    swatchBorder: "#F7B9CB",
  },
  {
    key: "lilac_film",
    label: "Lilac 35mm",
    shortLabel: "Lilac 35mm",
    swatchBg: "#9F93FC",
    swatchAccent: "#FFFFFF",
    swatchBorder: "#8375F5",
  },
  {
    key: "doodle_beans",
    label: "Bean Doodles",
    shortLabel: "Doodles",
    swatchBg: "#FFFFFF",
    swatchAccent: "#FF7AA2",
    swatchBorder: "#32222B",
  },
  {
    key: "blush_gingham",
    label: "Gingham Ribbon",
    shortLabel: "Gingham",
    swatchBg: "#FFE6EF",
    swatchAccent: "#E8527D",
    swatchBorder: "#F5B8CC",
  },
  {
    key: "classic",
    label: "Pure Ivory",
    shortLabel: "Pure Ivory",
    swatchBg: "#FFFDF9",
    swatchAccent: "#D4A3B3",
    swatchBorder: "#EED6DF",
  },
  {
    key: "retro_film",
    label: "35mm Noir",
    shortLabel: "35mm Noir",
    swatchBg: "#18151A",
    swatchAccent: "#E4E4E7",
    swatchBorder: "#3A333E",
  },
];

const DEFAULT_BRAND_FONT = '"Roobert", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function resolveBrandFont(): string {
  if (typeof window === "undefined") return DEFAULT_BRAND_FONT;
  try {
    const fallback = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue("--font-roobert-fallback")
      .trim();
    if (fallback) return `"Roobert", ${fallback}, -apple-system, BlinkMacSystemFont, sans-serif`;
  } catch {
    // Ignore computed style failures
  }
  return DEFAULT_BRAND_FONT;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function supportsCanvasFilter(ctx: CanvasRenderingContext2D): boolean {
  if (typeof ctx.filter !== "string") return false;
  const prev = ctx.filter;
  ctx.filter = "grayscale(1)";
  const supported = ctx.filter === "grayscale(1)";
  ctx.filter = prev;
  return supported;
}

/** Pixel-level fallback run on an untransformed offscreen canvas so transforms & clips are never corrupted */
function applyFallbackFilterToOffscreen(
  offCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  filterCss: string
) {
  if (!filterCss || filterCss === "none") return;
  try {
    const imgData = offCtx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const isMono = filterCss.includes("grayscale(1)");
    const sepiaMatch = filterCss.match(/sepia\(([\d.]+)\)/);
    const sepiaAmt = sepiaMatch ? Number(sepiaMatch[1]) : 0;
    const brightMatch = filterCss.match(/brightness\(([\d.]+)\)/);
    const bright = brightMatch ? Number(brightMatch[1]) : 1;
    const satMatch = filterCss.match(/saturate\(([\d.]+)\)/);
    const sat = satMatch ? Number(satMatch[1]) : 1;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      if (isMono) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const c = (luma - 128) * 1.18 + 128;
        r = g = b = c;
      } else {
        if (sepiaAmt > 0) {
          const sr = r * 0.393 + g * 0.769 + b * 0.189;
          const sg = r * 0.349 + g * 0.686 + b * 0.168;
          const sb = r * 0.272 + g * 0.534 + b * 0.131;
          r = r * (1 - sepiaAmt) + sr * sepiaAmt;
          g = g * (1 - sepiaAmt) + sg * sepiaAmt;
          b = b * (1 - sepiaAmt) + sb * sepiaAmt;
        }
        if (sat !== 1) {
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          r = luma + (r - luma) * sat;
          g = luma + (g - luma) * sat;
          b = luma + (b - luma) * sat;
        }
      }
      if (bright !== 1) {
        r *= bright;
        g *= bright;
        b *= bright;
      }

      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
    }
    offCtx.putImageData(imgData, 0, 0);
  } catch {
    // Tainted canvas guard
  }
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
  filterCss: string,
  hasNativeFilter: boolean
) {
  const imgW = img instanceof HTMLCanvasElement ? img.width : (img as HTMLImageElement).naturalWidth;
  const imgH = img instanceof HTMLCanvasElement ? img.height : (img as HTMLImageElement).naturalHeight;
  if (!imgW || !imgH) return;
  const imgRatio = imgW / imgH;
  const targetRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sWidth = imgW;
  let sHeight = imgH;

  if (imgRatio > targetRatio) {
    sWidth = imgH * targetRatio;
    sx = (imgW - sWidth) / 2;
  } else {
    sHeight = imgW / targetRatio;
    sy = (imgH - sHeight) / 2;
  }

  if (hasNativeFilter || filterCss === "none") {
    if (filterCss !== "none") ctx.filter = filterCss;
    ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
    ctx.filter = "none";
    return;
  }

  // Safari/WebView fallback: filter on an isolated offscreen canvas BEFORE drawing into clipped/rotated target!
  const offW = Math.max(1, Math.ceil(w));
  const offH = Math.max(1, Math.ceil(h));
  const off = document.createElement("canvas");
  off.width = offW;
  off.height = offH;
  const offCtx = off.getContext("2d");
  if (offCtx) {
    offCtx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, offW, offH);
    applyFallbackFilterToOffscreen(offCtx, offW, offH, filterCss);
    ctx.drawImage(off, x, y, w, h);
  } else {
    ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, w, h);
  }
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string,
  lineWidth = 4
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.32);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.12, -size * 0.5, -size * 0.65, 0, -size * 0.34);
  ctx.bezierCurveTo(size * 0.5, -size * 0.65, size * 0.5, -size * 0.12, 0, size * 0.32);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function drawRibbonBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  fill: string,
  stroke: string,
  rotation = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-24, -22, -38, 12, 0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(24, -22, 38, 12, 0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-16, 26);
  ctx.moveTo(4, 6);
  ctx.lineTo(16, 26);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBeanSticker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  outline: string,
  rotation = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);

  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.18, radius * 1.02, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.85, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(4, radius * 0.12);
  ctx.stroke();

  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.arc(-radius * 0.3, -radius * 0.1, radius * 0.09, 0, Math.PI * 2);
  ctx.arc(radius * 0.3, -radius * 0.1, radius * 0.09, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(232, 82, 125, 0.42)";
  ctx.beginPath();
  ctx.ellipse(-radius * 0.48, radius * 0.08, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(radius * 0.48, radius * 0.08, radius * 0.16, radius * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, radius * 0.04, radius * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(3, radius * 0.08);
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

export function renderPairfectStripCanvas(
  loadedImages: (HTMLImageElement | HTMLCanvasElement)[],
  style: StripStyleKey,
  filterCss: string,
  dateStr: string
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 2160;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable.");

  const W = canvas.width;
  const H = canvas.height;
  const BRAND_FONT = resolveBrandFont();
  const hasNativeFilter = supportsCanvasFilter(ctx);

  if (style === "strawberry_cafe") {
    ctx.fillStyle = "#FFF5F7";
    ctx.fillRect(0, 0, W, H);

    // Soft strawberry polka dots
    ctx.fillStyle = "rgba(255, 134, 168, 0.16)";
    for (let py = 180; py < H - 130; py += 90) {
      for (let px = 45; px < W; px += 108) {
        ctx.beginPath();
        ctx.arc(px + ((py / 90) % 2) * 54, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 9-stripe Strawberry Café Awning Scallops
    const stripeCount = 9;
    const stripeW = W / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sx = i * stripeW;
      ctx.fillStyle = i % 2 === 0 ? "#FF759B" : "#FFFDFE";
      ctx.fillRect(sx, 0, stripeW + 1, 80);
      ctx.beginPath();
      ctx.arc(sx + stripeW / 2, 80, stripeW / 2, 0, Math.PI);
      ctx.fill();
    }
    ctx.strokeStyle = "#F09DB6";
    ctx.lineWidth = 4;
    for (let i = 0; i < stripeCount; i++) {
      ctx.beginPath();
      ctx.arc(i * stripeW + stripeW / 2, 80, stripeW / 2, 0, Math.PI);
      ctx.stroke();
    }

    // Puffy rose-outlined PAIRFECT title
    ctx.save();
    ctx.font = `900 58px ${BRAND_FONT}`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 13;
    ctx.strokeStyle = "#E8527D";
    ctx.strokeText("PAIRFECT", W / 2, 188);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("PAIRFECT", W / 2, 188);
    ctx.restore();

    const marginX = 64;
    const frameW = W - marginX * 2; // 772
    const frameH = 532; // ~1.45:1 preserves Duo & Solo framing cleanly
    const startY = 232;
    const gapY = 58;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);

      ctx.save();
      if (idx === 0) {
        ctx.fillStyle = "#FFFFFF";
        drawRoundedRect(ctx, marginX - 12, fy - 12, frameW + 24, frameH + 24, 34);
        ctx.fill();
        ctx.strokeStyle = "#F4A4BD";
        ctx.lineWidth = 5;
        ctx.stroke();

        drawRoundedRect(ctx, marginX, fy, frameW, frameH, 24);
        ctx.clip();
        drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      } else if (idx === 1) {
        ctx.translate(W / 2, fy + frameH / 2);
        ctx.rotate(-0.03);
        ctx.beginPath();
        ctx.ellipse(0, 0, frameW / 2 + 12, frameH / 2 + 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = "#E8527D";
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 0, frameW / 2 - 2, frameH / 2 - 2, 0, 0, Math.PI * 2);
        ctx.clip();
        drawImageCover(ctx, img, -frameW / 2, -frameH / 2, frameW, frameH, filterCss, hasNativeFilter);
      } else {
        ctx.fillStyle = "#FFFFFF";
        drawRoundedRect(ctx, marginX - 12, fy - 12, frameW + 24, frameH + 24, 86);
        ctx.fill();
        ctx.strokeStyle = "#F4A4BD";
        ctx.lineWidth = 5;
        ctx.stroke();

        drawRoundedRect(ctx, marginX, fy, frameW, frameH, 74);
        ctx.clip();
        drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      }
      ctx.restore();
    });

    // Matching 4 cutesy Pairfect charms
    drawRibbonBow(ctx, 102, 244, 1.35, "#FFB3C9", "#E8527D", -0.25);
    drawHeart(ctx, W - 90, 816, 40, "#FF6F96", "#FFFFFF", 6);
    drawBeanSticker(ctx, 114, 1942, 48, "#FFD1E0", "#492133", -0.16);
    drawRibbonBow(ctx, W - 108, 1945, 1.25, "#FFE39E", "#E8527D", 0.22);

    // Clean cream footer matching preview
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, H - 144, W, 144);
    ctx.fillStyle = "#F5B8CC";
    ctx.fillRect(0, H - 144, W, 4);

    ctx.fillStyle = "#E8527D";
    ctx.font = `800 32px ${BRAND_FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("BERRY CAFÉ", marginX, H - 64, frameW * 0.52);

    ctx.fillStyle = "#8C5D6F";
    ctx.font = `600 22px ${MONO_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(dateStr, W - marginX, H - 64, frameW * 0.44);

    ctx.fillStyle = "rgba(140, 93, 111, 0.72)";
    ctx.font = `600 16px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("pairfect.site", W / 2, H - 22);
  } else if (style === "lilac_film") {
    ctx.fillStyle = "#9E92FA";
    ctx.fillRect(0, 0, W, H);

    const marginX = 76;
    const frameW = W - marginX * 2; // 748
    const frameH = 560; // ~1.34:1
    const startY = 82;
    const gapY = 48;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);

      ctx.save();
      drawRoundedRect(ctx, marginX, fy, frameW, frameH, 16);
      ctx.clip();
      drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.font = `bold 18px ${MONO_FONT}`;
      ctx.translate(38, fy + frameH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText(`PAIRFECT  ▸  0${idx + 1}A`, 0, 6);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.font = `bold 18px ${MONO_FONT}`;
      ctx.translate(W - 38, fy + frameH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText("KEEP THIS MEMORY", 0, 6);
      ctx.restore();
    });

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `italic bold 50px Georgia, serif`;
    ctx.textAlign = "left";
    ctx.fillText("pairfect", marginX, H - 102, frameW * 0.52);

    ctx.font = `600 22px ${MONO_FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "right";
    ctx.fillText(dateStr, W - marginX, H - 106, frameW * 0.44);

    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = `600 16px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("pairfect.site", W / 2, H - 40);
  } else if (style === "doodle_beans") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    const marginX = 58;
    const frameW = W - marginX * 2; // 784
    const frameH = 560;
    const startY = 90;
    const gapY = 42;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);
      ctx.save();
      drawRoundedRect(ctx, marginX, fy, frameW, frameH, 16);
      ctx.clip();
      drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      ctx.restore();
    });

    // Matching overlapping Couple Beans + Heart + Bow stickers
    drawBeanSticker(ctx, 118, 128, 66, "#FFC1D6", "#2A1B23", -0.18);
    drawHeart(ctx, W - 98, 120, 44, "#FF759B", "#2A1B23", 6);
    drawBeanSticker(ctx, W - 110, 692, 64, "#BDE0FE", "#2A1B23", 0.2);
    drawBeanSticker(ctx, 112, 1300, 62, "#FFE5A8", "#2A1B23", -0.14);
    drawRibbonBow(ctx, W - 104, 1848, 1.35, "#FFB3C9", "#2A1B23", 0.2);

    ctx.fillStyle = "#2A1B23";
    ctx.font = `800 42px ${BRAND_FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("us two, always ♡", marginX, H - 108, frameW * 0.54);

    ctx.fillStyle = "#6B4E5D";
    ctx.font = `600 22px ${MONO_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(dateStr, W - marginX, H - 112, frameW * 0.42);

    ctx.fillStyle = "rgba(107, 78, 93, 0.72)";
    ctx.font = `600 16px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("pairfect.site", W / 2, H - 44);
  } else if (style === "blush_gingham") {
    ctx.fillStyle = "#FFF7FA";
    ctx.fillRect(0, 0, W, H);
    const tile = 48;
    ctx.fillStyle = "rgba(255, 182, 206, 0.28)";
    for (let x = 0; x < W; x += tile * 2) ctx.fillRect(x, 0, tile, H);
    for (let y = 0; y < H; y += tile * 2) ctx.fillRect(0, y, W, tile);

    const marginX = 64;
    const frameW = W - marginX * 2; // 772
    const frameH = 548;
    const startY = 98;
    const gapY = 46;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);

      ctx.save();
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, marginX - 12, fy - 12, frameW + 24, frameH + 24, 24);
      ctx.fill();
      ctx.strokeStyle = "#F5B8CC";
      ctx.lineWidth = 4;
      ctx.stroke();

      drawRoundedRect(ctx, marginX, fy, frameW, frameH, 16);
      ctx.clip();
      drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      ctx.restore();
    });

    drawRibbonBow(ctx, 108, 102, 1.45, "#FFB3C9", "#E8527D", -0.32);
    drawRibbonBow(ctx, W - 108, 102, 1.45, "#FFB3C9", "#E8527D", 0.32);

    // Beaded letter charms
    const beads = ["P", "A", "I", "R", "F", "E", "C", "T"];
    const beadStep = 74;
    const startBeadX = W / 2 - ((beads.length - 1) * beadStep) / 2;
    const beadY = H - 160;
    beads.forEach((ch, idx) => {
      const bx = startBeadX + idx * beadStep;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, beadY, 30, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#F3A8C1";
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = "#C93563";
      ctx.font = `800 28px ${BRAND_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ch, bx, beadY + 2);
      ctx.restore();
    });

    ctx.fillStyle = "#6B4E5D";
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`${dateStr}  ·  pairfect.site`, W / 2, H - 64);
  } else if (style === "retro_film") {
    ctx.fillStyle = "#161318";
    ctx.fillRect(0, 0, W, H);

    const sprocketPitch = 56;
    const totalSprockets = Math.floor(H / sprocketPitch);
    for (let i = 0; i < totalSprockets; i++) {
      const sy = i * sprocketPitch + 16;
      ctx.fillStyle = "#E8E3EA";
      drawRoundedRect(ctx, 18, sy, 18, 30, 4);
      ctx.fill();
      drawRoundedRect(ctx, W - 36, sy, 18, 30, 4);
      ctx.fill();
    }

    ctx.fillStyle = "#F4EDF2";
    ctx.font = `bold 26px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("PAIRFECT · 35MM", W / 2, 72);

    const marginX = 64;
    const frameW = W - marginX * 2;
    const frameH = 550;
    const startY = 112;
    const gapY = 54;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);
      ctx.save();
      drawRoundedRect(ctx, marginX, fy, frameW, frameH, 8);
      ctx.clip();
      drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      ctx.restore();

      ctx.fillStyle = "#A99AB0";
      ctx.font = `bold 18px ${MONO_FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(`▲ ${idx + 24}A`, marginX + 10, fy + frameH + 30);
    });

    ctx.fillStyle = "#D4C8DA";
    ctx.font = `bold 21px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`${dateStr}  ·  pairfect.site`, W / 2, H - 64);
  } else {
    // Pure Ivory Minimal Blush Strip
    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#F2D5DF";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    const marginX = 56;
    const frameW = W - marginX * 2; // 788
    const frameH = 566;
    const startY = 66;
    const gapY = 40;

    loadedImages.forEach((img, idx) => {
      const fy = startY + idx * (frameH + gapY);
      ctx.save();
      drawRoundedRect(ctx, marginX, fy, frameW, frameH, 10);
      ctx.clip();
      drawImageCover(ctx, img, marginX, fy, frameW, frameH, filterCss, hasNativeFilter);
      ctx.restore();

      // Crisp frame number corner stamp matching preview
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.font = `700 20px ${MONO_FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(`0${idx + 1}`, marginX + frameW - 18, fy + frameH - 18);
    });

    ctx.fillStyle = "#EFE3E7";
    ctx.fillRect(marginX, H - 156, frameW, 2);

    ctx.fillStyle = "#3D2432";
    ctx.font = `800 32px ${BRAND_FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("PAIRFECT", marginX, H - 78, frameW * 0.52);

    ctx.fillStyle = "#6B4E5D";
    ctx.font = `600 22px ${MONO_FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(dateStr, W - marginX, H - 80, frameW * 0.44);

    ctx.fillStyle = "rgba(107, 78, 93, 0.72)";
    ctx.font = `600 16px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("pairfect.site", W / 2, H - 30);
  }

  return canvas;
}
