import {
  ATMOSPHERE_EFFECTS,
  BOTANICAL_FLOWERS,
  GREENERY_OPTIONS,
  RIBBON_STYLES,
  WRAPPING_STYLES,
  type ArrangementPosition,
} from "./flowers-data";

export interface BouquetDesign {
  flowers: string[];
  wrappingId: string;
  ribbonId: string;
  greeneryId: string;
  atmosphereId: string;
  toName: string;
  fromName: string;
  message: string;
  seed: number;
  isMono: boolean;
  positions?: ArrangementPosition[];
}

export interface ReceivedBouquet extends BouquetDesign {
  id: string;
  createdAt: string;
  read: boolean;
}

export const BOUQUET_NAME_LIMIT = 100;
export const BOUQUET_NOTE_LIMIT = 1600;

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function validKey(value: unknown, options: Record<string, unknown>): value is string {
  return typeof value === "string" && Object.hasOwn(options, value);
}

function within(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function parsePositions(value: unknown, flowers: string[]): ArrangementPosition[] | undefined {
  if (!Array.isArray(value) || value.length !== flowers.length) return;
  const positions: ArrangementPosition[] = [];
  for (const position of value) {
    const p = object(position);
    if (!p || !validKey(p.flowerId, BOTANICAL_FLOWERS) || !within(p.x, -460, 460) || !within(p.y, -540, 540) ||
        !within(p.rotation, -180, 180) || !within(p.scale, 0.1, 3) || !within(p.zIndex, 0, 100)) return;
    positions.push({ flowerId: p.flowerId, x: p.x, y: p.y, rotation: p.rotation, scale: p.scale, zIndex: p.zIndex });
  }
  if (positions.map(position => position.flowerId).sort().join(",") !== [...flowers].sort().join(",")) return;
  return positions;
}

export function parseBouquetDesign(value: unknown, legacy = false): BouquetDesign | null {
  const data = object(value);
  if (!data) return null;
  const { flowers, toName, fromName, message, seed, isMono } = data;
  const rawWrapping = data.wrappingId ?? data.wrapping;
  const wrappingId = legacy && typeof rawWrapping === "string" ? rawWrapping.replace(/^(wrap|vase)-/, "") : rawWrapping;
  const ribbonId = data.ribbonId ?? data.ribbon;
  const greeneryId = data.greeneryId ?? data.greenery;
  const atmosphereId = data.atmosphereId ?? data.atmosphere;

  if (!Array.isArray(flowers) || flowers.length < 1 || flowers.length > 10 ||
      !flowers.every(flower => validKey(flower, BOTANICAL_FLOWERS))) return null;
  if (!legacy && (
    !validKey(wrappingId, WRAPPING_STYLES) || !validKey(ribbonId, RIBBON_STYLES) ||
    !validKey(greeneryId, GREENERY_OPTIONS) || !validKey(atmosphereId, ATMOSPHERE_EFFECTS) ||
    typeof toName !== "string" || !toName.trim() || toName.length > BOUQUET_NAME_LIMIT ||
    typeof fromName !== "string" || !fromName.trim() || fromName.length > BOUQUET_NAME_LIMIT ||
    typeof message !== "string" || message.length > BOUQUET_NOTE_LIMIT ||
    !within(seed, 0, 1) || typeof isMono !== "boolean"
  )) return null;
  const positions = parsePositions(data.positions, flowers);
  if (!legacy && data.positions !== undefined && !positions) return null;

  return {
    flowers,
    wrappingId: validKey(wrappingId, WRAPPING_STYLES) ? wrappingId : "classic",
    ribbonId: validKey(ribbonId, RIBBON_STYLES) ? ribbonId : "gold",
    greeneryId: validKey(greeneryId, GREENERY_OPTIONS) ? greeneryId : "eucalyptus",
    atmosphereId: validKey(atmosphereId, ATMOSPHERE_EFFECTS) ? atmosphereId : "petals",
    toName: typeof toName === "string" ? toName : "",
    fromName: typeof fromName === "string" ? fromName : "",
    message: typeof message === "string" ? message : "",
    seed: within(seed, 0, 1) ? seed : 0.42,
    isMono: isMono === true,
    positions,
  };
}
