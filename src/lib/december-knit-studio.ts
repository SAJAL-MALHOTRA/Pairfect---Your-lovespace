export type GarmentMode = "sweater" | "kambal";
export type MotifPlacement = "big-centre" | "all-over";

export interface KnitPalette {
  id: string;
  label: string;
  base: string;
  accent: string;
  contrast: string;
  rib: string;
  leaf: string;
  dots: [string, string, string];
}

export interface KnitMotif {
  id: string;
  label: string;
  noun: string;
  grid: string[]; // 11x11 or 13x11 mini jacquard grid
  heroGrid?: string[]; // Optional high-detail center motif
}

export const KNIT_PALETTES: KnitPalette[] = [
  {
    id: "blush",
    label: "Blush",
    base: "#E4A8BA",
    accent: "#FDF2F6",
    contrast: "#C84B74",
    rib: "#EFBFD0",
    leaf: "#82C99A",
    dots: ["#341522", "#E4A8BA", "#FDF2F6"],
  },
  {
    id: "lilac",
    label: "Lilac",
    base: "#C8B3E6",
    accent: "#F8F3FF",
    contrast: "#7C58B8",
    rib: "#DCCCF3",
    leaf: "#86CFA1",
    dots: ["#2D1B44", "#C8B3E6", "#F8F3FF"],
  },
  {
    id: "vanilla",
    label: "Vanilla",
    base: "#EFE2D0",
    accent: "#FFFDF9",
    contrast: "#CC5577",
    rib: "#F5ECE0",
    leaf: "#74B888",
    dots: ["#2D1520", "#CC5577", "#FFFDF9"],
  },
  {
    id: "berry",
    label: "Berry",
    base: "#B93B62",
    accent: "#FFEFF4",
    contrast: "#6D1835",
    rib: "#D0567B",
    leaf: "#8FD4A4",
    dots: ["#4E1226", "#E57A9B", "#FFF4F7"],
  },
  {
    id: "baby-blue",
    label: "Baby blue",
    base: "#9ECAE8",
    accent: "#F2FAFF",
    contrast: "#3B6FA0",
    rib: "#BEE0F5",
    leaf: "#7CC79B",
    dots: ["#1B3552", "#9ECAE8", "#F2FAFF"],
  },
  {
    id: "peach",
    label: "Peach",
    base: "#F2B6A0",
    accent: "#FFF5F0",
    contrast: "#CC5645",
    rib: "#F8CEBF",
    leaf: "#7DC492",
    dots: ["#3F1E1A", "#F2B6A0", "#FFF5F0"],
  },
  {
    id: "matcha",
    label: "Matcha",
    base: "#B5CCA9",
    accent: "#F6FAF2",
    contrast: "#4C754A",
    rib: "#CDDFC3",
    leaf: "#5E945B",
    dots: ["#243824", "#B5CCA9", "#F6FAF2"],
  },
  {
    id: "butter",
    label: "Butter",
    base: "#EED78E",
    accent: "#FFFDF2",
    contrast: "#B87A24",
    rib: "#F6E5AF",
    leaf: "#77BD89",
    dots: ["#402C10", "#EED78E", "#FFFDF2"],
  },
  {
    id: "midnight",
    label: "Midnight",
    base: "#2B385B",
    accent: "#EDF2FF",
    contrast: "#EB6A94",
    rib: "#3D4E7A",
    leaf: "#7ED19E",
    dots: ["#182036", "#EB6A94", "#EDF2FF"],
  },
  {
    id: "kambal-red",
    label: "Kambal red",
    base: "#A8243E",
    accent: "#FFF0F2",
    contrast: "#580F1E",
    rib: "#C43E59",
    leaf: "#87D19E",
    dots: ["#4A0F1B", "#D9526D", "#FFE8ED"],
  },
];

// Legend inside motif matrices:
// . = garment base yarn
// A = palette.accent (cream/snow)
// C = palette.contrast (berry/rose/navy accent)
// L = palette.leaf (green stem/leaves)
// W = pure warm ivory (#FFFDF9)
// Y = golden pollen/star (#F5CE5B)
export const KNIT_MOTIFS: KnitMotif[] = [
  {
    id: "hearts",
    label: "Hearts",
    noun: "Heart",
    grid: [
      "..CC...CC..",
      ".CCCC.CCCC.",
      "CCCCCACCCCC",
      "CCCCAAACCCC",
      "CCCCCCCCCCC",
      ".CCCCCCCCC.",
      "..CCCCCCC..",
      "...CCCCC...",
      "....CCC....",
      ".....C.....",
    ],
    heroGrid: [
      "...CCCCCCC.....CCCCCCC...",
      "..CCCCCCCCC...CCCCCCCCC..",
      ".CCCCCCCCCCC.CCCCCCCCCCC.",
      "CCCCCCAAACCCCCCCCCCAAACCC",
      "CCCCCAWAAACCCCCCCCAWAAACC",
      "CCCCCCCCCCCCCCCCCCCCCCCCC",
      "CCCCCCCCCCCCCCCCCCCCCCCCC",
      ".CCCCCCCCCCCCCCCCCCCCCCC.",
      "..CCCCCCCCCCCCCCCCCCCCC..",
      "...CCCCCCCCCCCCCCCCCCC...",
      "....CCCCCCCCCCCCCCCCC....",
      ".....CCCCCCCCCCCCCCC.....",
      "......CCCCCCCCCCCCC......",
      ".......CCCCCCCCCCC.......",
      "........CCCCCCCCC........",
      ".........CCCCCCC.........",
      "..........CCCCC..........",
      "...........CCC...........",
      "............C............",
    ],
  },
  {
    id: "bows",
    label: "Bows",
    noun: "Fluffy Bow",
    grid: [
      ".CCC...CCC.",
      "CAAAC.CAAAC",
      "CAAACCAAAAC",
      ".CCCCCCCCCC",
      "..CCACCCC..",
      "..CCC.CCC..",
      ".CCC...CCC.",
      "CCC.....CCC",
      "CC.......CC",
      "...........",
    ],
    heroGrid: [
      "..CCCCCC.........CCCCCC..",
      ".CCCCCCCC.......CCCCCCCC.",
      "CCCAAAAACC.....CCAAAAACCC",
      "CCAAAAAAACC...CCAAAAAAACC",
      "CCAAWWAAAACC.CCAAWWAAAACC",
      "CCAAAAAAACCCCCCCAAAAAAACC",
      ".CCAAAAACCCAAACCAAAAACCC.",
      "..CCCCCCCCAWWWACCCCCCCC..",
      "....CCCCCCAAAAACCCCCC....",
      ".....CCCCCCCCCCCCCCC.....",
      "....CCCCCCC..CCCCCCC.....",
      "...CCCCCC......CCCCCC....",
      "..CCCCCC........CCCCCC...",
      ".CCCCCC..........CCCCCC..",
      ".CCCCC............CCCCC..",
      "CCCCC..............CCCCC.",
      "CCCC................CCCC.",
      ".CC..................CC..",
    ],
  },
  {
    id: "daisies",
    label: "Daisies",
    noun: "Daisy",
    grid: [
      "....AAA....",
      ".AA.AAA.AA.",
      "AAAA.Y.AAAA",
      "AA.YYYYY.AA",
      "....YYY....",
      "AA.YYYYY.AA",
      "AAAA.Y.AAAA",
      ".AA.AAA.AA.",
      "....AAA....",
      ".....L.....",
      "...LLLL....",
    ],
    heroGrid: [
      ".........AAAAA...........",
      "........AAAAAAA..........",
      "...AAA..AAAAAAA..AAA.....",
      "..AAAAA..AAAAA..AAAAA....",
      ".AAAAAAA..AAA..AAAAAAA...",
      ".AAAAAAA.YYYYY.AAAAAAA...",
      "..AAAAA.YYYYYYY.AAAAA....",
      "....AAA.YYYYYYY.AAA......",
      "..AAAAA.YYYYYYY.AAAAA....",
      ".AAAAAAA.YYYYY.AAAAAAA...",
      ".AAAAAAA..AAA..AAAAAAA...",
      "..AAAAA..AAAAA..AAAAA....",
      "...AAA..AAAAAAA..AAA.....",
      "........AAAAAAA..........",
      ".........AAAAA...........",
      "...........L.............",
      ".......LL..L..LL.........",
      "........LLLLLLL..........",
    ],
  },
  {
    id: "strawberries",
    label: "Strawberries",
    noun: "Berry",
    grid: [
      "....LLL....",
      "..LLLLLLL..",
      "..CCCCCCC..",
      ".CCACCCACC.",
      "CCCCCCCCCCC",
      "CCCACCCCACC",
      ".CCCCCCCCC.",
      ".CCACCCACC.",
      "..CCCCCCC..",
      "...CCCCC...",
      "....CCC....",
    ],
    heroGrid: [
      ".........LLLLLLL.........",
      ".......LLLLLLLLLLL.......",
      ".....LLLLLLLCLLLLLLL.....",
      ".....CCCCCCCCCCCCCCC.....",
      "....CCCCCCCCCCCCCCCCC....",
      "...CCCCACCCCCCCACCCCCC...",
      "...CCCCCCCACCCCCCCCCCC...",
      "...CCCCCCCCCCCCCCACCCC...",
      "....CCCACCCCCCCCCCCCC....",
      "....CCCCCCCCCCACCCCCC....",
      ".....CCCCACCCCCCCCCC.....",
      "......CCCCCCCCCCCCC......",
      ".......CCACCCCCCAC.......",
      "........CCCCCCCCC........",
      ".........CCCCCCC.........",
      "..........CCCCC..........",
      "...........CCC...........",
    ],
  },
  {
    id: "cherries",
    label: "Cherries",
    noun: "Cherry",
    grid: [
      ".....LLL...",
      "....LL.L...",
      "...LL..LL..",
      "..LL....L..",
      ".CCC...CCC.",
      "CAACC.CAACC",
      "CCCCC.CCCCC",
      "CCCCC.CCCCC",
      ".CCC...CCC.",
    ],
    heroGrid: [
      "..........LLLLLL.........",
      "........LLLL..LLLL.......",
      ".......LLL......LLL......",
      "......LL..........LL.....",
      ".....LL............LL....",
      "..CCCCCC........CCCCCC...",
      ".CCCCCCCC......CCCCCCCC..",
      "CCCAWCCCCC....CCCAWCCCCC.",
      "CCCWWCCCCC....CCCWWCCCCC.",
      "CCCCCCCCCC....CCCCCCCCCC.",
      "CCCCCCCCCC....CCCCCCCCCC.",
      ".CCCCCCCC......CCCCCCCC..",
      "..CCCCCC........CCCCCC...",
    ],
  },
  {
    id: "butterflies",
    label: "Butterflies",
    noun: "Butterfly",
    grid: [
      ".CCC.C.CCC.",
      "CAAACCCAAAC",
      "CAWCCCCCWAC",
      "CCCCCCCCCCC",
      ".CCCCCCCCC.",
      "..CCC.CCC..",
      ".CAACCAAAC.",
      ".CCCCCCCCC.",
      "..CCC.CCC..",
    ],
    heroGrid: [
      ".CCCCCCC...C...CCCCCCC...",
      "CCCCAAAAC..C..CAAAACCCCC.",
      "CCCAWWAAACCCC.CAAAWWACCC.",
      "CCCAAAAAACCCCCAAAAAAACCC.",
      ".CCCCCCCCCCCCCCCCCCCCCCC.",
      "..CCCCCCCCCCCCCCCCCCCCC..",
      "....CCCCCCCCCCCCCCCCC....",
      "..CCCCCC..CCC..CCCCCC....",
      ".CCCAAACC.CCC.CCAAACCC...",
      ".CCCCCCCC.CCC.CCCCCCCC...",
      "..CCCCCC...C...CCCCCC....",
      "...CCCC.........CCCC.....",
    ],
  },
  {
    id: "bunnies",
    label: "Bunnies",
    noun: "Bunny",
    grid: [
      "..AA...AA..",
      "..AC...CA..",
      "..AA...AA..",
      "..AAAAAAA..",
      ".AAWAAAWAA.",
      ".AAAAYAAAA.",
      "..AAACAAA..",
      "...AAAAA...",
      "..AAAAAAA..",
      "..AAAAAAA..",
      "...AA.AA...",
    ],
    heroGrid: [
      ".....AAA.......AAA.......",
      "....AAACA.....ACAAA......",
      "....AAACA.....ACAAA......",
      "....AAACA.....ACAAA......",
      ".....AAA.......AAA.......",
      "....AAAAAAAAAAAAAAA......",
      "...AAAAAAAAAAAAAAAAA.....",
      "..AAAACAAAAAAAAACAAAA....",
      "..AAAACAAAAAAAAACAAAA....",
      "..AAAAAACCCCCAAAAAAAA....",
      "...AAAAAAAAAAAAAAAAA.....",
      ".....AAAAAAAAAAAAA.......",
      "....AAAAAAAAAAAAAAA......",
      "...AAAAAAAACAAAAAAAA.....",
      "...AAAAAAAAAAAAAAAAA.....",
      "....AAAAAA..AAAAAAA......",
    ],
  },
  {
    id: "teddies",
    label: "Teddies",
    noun: "Teddy",
    grid: [
      ".AA.....AA.",
      "ACAAAAAAAACA".slice(0, 11),
      ".AAAAAAAAA.",
      "AAAWAAAWAAA",
      "AAAACWCAAAA",
      ".AAAAAAAAA.",
      "..AAAAAAA..",
      ".AAAAAAAAA.",
      "..AAAAAAA..",
      "...AA.AA...",
    ],
    heroGrid: [
      "..AAAA.............AAAA..",
      ".AACAAA..AAAAAAA..AAACAA.",
      ".AAAAA..AAAAAAAAA..AAAAA.",
      "..AAAAAAAAAAAAAAAAAAAAA..",
      "..AAAAACAAAAAAAAACAAAAA..",
      "..AAAAAAAACCCCCAAAAAAAA..",
      "...AAAAAAACWWWCAAAAAAA...",
      "....AAAAAAAAAAAAAAAAA....",
      ".....AAAAAAAAAAAAAAA.....",
      "...AAAAAAAAAAAAAAAAAAA...",
      "..AAAAAACCCCCCCCCAAAAAA..",
      "..AAAAAACCCCCCCCCAAAAAA..",
      "...AAAAAAAAAAAAAAAAAAA...",
      "....AAAAAA.....AAAAAA....",
      "....AAAAA.......AAAAA....",
    ],
  },
  {
    id: "clouds",
    label: "Clouds",
    noun: "Cloud",
    grid: [
      "....AAA....",
      "..AAAAAAA..",
      ".AAAAAAAAA.",
      "AAAAAAAAAAA",
      "AAAAAAAAAAA",
      ".AAAAAAAAA.",
      "..C..C..C..",
      ".C..C..C...",
    ],
    heroGrid: [
      "........AAAAAAA..........",
      "......AAAAAAAAAAA........",
      "...AAAAAAAAAAAAAAAAA.....",
      "..AAAAAAAAAAAAAAAAAAA....",
      ".AAAAAAAAAAAAAAAAAAAAA...",
      ".AAAAAAAAAAAAAAAAAAAAA...",
      "..AAAAAAAAAAAAAAAAAAA....",
      "....C.....C.....C........",
      "...C.....C.....C.........",
      "..C.....C.....C..........",
    ],
  },
  {
    id: "mushrooms",
    label: "Mushrooms",
    noun: "Mushroom",
    grid: [
      "...CCCCC...",
      ".CCACCCACC.",
      "CCCAACACCCC",
      "CCCCCCCCCCC",
      "CCACCACCCCC",
      "...AAAAA...",
      "...AAAAA...",
      "...AAAAA...",
      "..AAAAAAA..",
    ],
    heroGrid: [
      "......CCCCCCCCCCC........",
      "....CCCAAACCCCCCACCC.....",
      "..CCCCCAAACCCCCCAAACCC...",
      ".CCCCCCCCCCCCCCCCCCCCCC..",
      ".CCAAACCCCCCAACCCCCCCCC..",
      ".CCCCCCCCCCCCCCCCCCCCCC..",
      "......AAAAAAAAAAA........",
      ".......AAAAAAAAA.........",
      ".......AAAAAAAAA.........",
      ".......AAAAAAAAA.........",
      "......AAAAAAAAAAA........",
    ],
  },
  {
    id: "paws",
    label: "Paws",
    noun: "Paw",
    grid: [
      "..CC...CC..",
      "C.CC...CC.C",
      "CC.......CC",
      "...CCCCC...",
      "..CCCCCCC..",
      ".CCCCCCCCC.",
      ".CCCCCCCCC.",
      "..CC...CC..",
    ],
    heroGrid: [
      ".....CCC.......CCC.......",
      "....CCCCC.....CCCCC......",
      ".CCC.CCC.......CCC.CCC...",
      "CCCCC.............CCCCC..",
      ".CCC....CCCCCCC....CCC...",
      "......CCCCCCCCCCC........",
      ".....CCCCCCCCCCCCC.......",
      ".....CCCCCCCCCCCCC.......",
      "......CCCCCCCCCCC........",
      ".......CCC...CCC.........",
    ],
  },
  {
    id: "stars",
    label: "Stars",
    noun: "Star",
    grid: [
      ".....A.....",
      "....AAA....",
      ".AAAAAAAAA.",
      "..AAAAAAA..",
      "...AAAAA...",
      "..AAA.AAA..",
      ".AA.....AA.",
    ],
    heroGrid: [
      "..........AAA............",
      ".........AAAAA...........",
      "........AAAAAAA..........",
      ".AAAAAAAAAAAAAAAAAAAAA...",
      "..AAAAAAAAAAAAAAAAAAA....",
      "....AAAAAAAAAAAAAAA......",
      ".....AAAAAAAAAAAAA.......",
      "....AAAAAAAAAAAAAAA......",
      "...AAAAAA.....AAAAAA.....",
      "..AAAA...........AAAA....",
      ".AA.................AA...",
    ],
  },
  {
    id: "snowflakes",
    label: "Snowflakes",
    noun: "Snowflake",
    grid: [
      ".....A.....",
      ".A...A...A.",
      "..A.AAA.A..",
      "...AAAAA...",
      "AAAAAAAAAAA",
      "...AAAAA...",
      "..A.AAA.A..",
      ".A...A...A.",
      ".....A.....",
    ],
    heroGrid: [
      "..........AAA............",
      "...AA......A......AA.....",
      "....AA...AAAAA...AA......",
      ".....AA..AAAAA..AA.......",
      "..AAAAAAAAAAAAAAAAAAA....",
      "....AAAAAAAAAAAAAAA......",
      "..AAAAAAAAAAAAAAAAAAA....",
      ".....AA..AAAAA..AA.......",
      "....AA...AAAAA...AA......",
      "...AA......A......AA.....",
      "..........AAA............",
    ],
  },
  {
    id: "roses",
    label: "Roses",
    noun: "Rose",
    grid: [
      "...CCCCC...",
      ".CCAAAAACC.",
      "CCAACCCAAAC",
      "CCACCCCACAC",
      ".CCCCCCCCC.",
      "..CCCCCCC..",
      ".LL..L..LL.",
      "LLLL.L.LLLL",
      ".....L.....",
    ],
    heroGrid: [
      "......CCCCCCCCCCC........",
      "....CCCAAAAAAAAACCC......",
      "...CCAAACCCCCCCAAACC.....",
      "..CCAACCCCCCCCCCCAACC....",
      "..CCACCAAACCAAACCAACC....",
      "..CCACCCCCCCCCCCCAACC....",
      "...CCCAACCCCCCCAAACC.....",
      "....CCCCCCCCCCCCCCC......",
      "......CCCCCCCCCCC........",
      "...LLL.....L.....LLL.....",
      "..LLLLL....L....LLLLL....",
      "....LLLLLLLLLLLLLLL......",
      "...........L.............",
    ],
  },
];

// Clean 3x5 knitted pixel font for Phool wala kambal banner
const PIXEL_FONT_3X5: Record<string, string[]> = {
  A: [".A.", "A.A", "AAA", "A.A", "A.A"],
  B: ["AA.", "A.A", "AA.", "A.A", "AA."],
  C: [".AA", "A..", "A..", "A..", ".AA"],
  D: ["AA.", "A.A", "A.A", "A.A", "AA."],
  E: ["AAA", "A..", "AA.", "A..", "AAA"],
  F: ["AAA", "A..", "AA.", "A..", "A.."],
  G: [".AA", "A..", "A.A", "A.A", ".AA"],
  H: ["A.A", "A.A", "AAA", "A.A", "A.A"],
  I: ["AAA", ".A.", ".A.", ".A.", "AAA"],
  J: ["..A", "..A", "..A", "A.A", ".A."],
  K: ["A.A", "A.A", "AA.", "A.A", "A.A"],
  L: ["A..", "A..", "A..", "A..", "AAA"],
  M: ["A.A", "AAA", "AAA", "A.A", "A.A"],
  N: ["A.A", "AAA", "AAA", "AAA", "A.A"],
  O: [".A.", "A.A", "A.A", "A.A", ".A."],
  P: ["AA.", "A.A", "AA.", "A..", "A.."],
  Q: [".A.", "A.A", "A.A", ".AA", "..A"],
  R: ["AA.", "A.A", "AA.", "A.A", "A.A"],
  S: [".AA", "A..", ".A.", "..A", "AA."],
  T: ["AAA", ".A.", ".A.", ".A.", ".A."],
  U: ["A.A", "A.A", "A.A", "A.A", ".A."],
  V: ["A.A", "A.A", "A.A", ".A.", ".A."],
  W: ["A.A", "A.A", "AAA", "AAA", "A.A"],
  X: ["A.A", "A.A", ".A.", "A.A", "A.A"],
  Y: ["A.A", "A.A", ".A.", ".A.", ".A."],
  Z: ["AAA", "..A", ".A.", "A..", "AAA"],
  "0": ["AAA", "A.A", "A.A", "A.A", "AAA"],
  "1": [".A.", "AA.", ".A.", ".A.", "AAA"],
  "2": ["AA.", "..A", ".A.", "A..", "AAA"],
  "3": ["AAA", "..A", ".AA", "..A", "AAA"],
  "4": ["A.A", "A.A", "AAA", "..A", "..A"],
  "5": ["AAA", "A..", "AA.", "..A", "AA."],
  "6": [".AA", "A..", "AAA", "A.A", "AAA"],
  "7": ["AAA", "..A", ".A.", ".A.", ".A."],
  "8": ["AAA", "A.A", "AAA", "A.A", "AAA"],
  "9": ["AAA", "A.A", "AAA", "..A", "AA."],
  "+": ["...", ".A.", "AAA", ".A.", "..."],
  "-": ["...", "...", "AAA", "...", "..."],
  "♥": ["A.A", "AAA", "AAA", ".A.", "..."],
  "♡": ["A.A", "A.A", "AAA", ".A.", "..."],
  " ": ["...", "...", "...", "...", "..."],
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeRgb([r, g, b]: [number, number, number], factor: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `rgb(${clamp(r1 + (r2 - r1) * t)}, ${clamp(g1 + (g2 - g1) * t)}, ${clamp(b1 + (b2 - b1) * t)})`;
}

function resolveGlyphHex(token: string, palette: KnitPalette): string | null {
  switch (token) {
    case "A":
      return palette.accent;
    case "C":
      return palette.contrast;
    case "L":
      return palette.leaf;
    case "W":
      return "#FFFDF9";
    case "Y":
      return "#F5CE5B";
    default:
      return null;
  }
}

function drawVStitch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  hex: string,
  shade: number
) {
  const rgb = hexToRgb(hex);
  const darkCol = shadeRgb(rgb, shade * 0.72);
  const mainCol = shadeRgb(rgb, shade);
  const hiCol = shadeRgb(rgb, Math.min(1.22, shade * 1.15));

  // Subtle knit valley shadow under loop
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.48, cy - h * 0.44, w * 0.96, h * 0.9, w * 0.25);
  ctx.fill();

  // Left yarn leg (\)
  ctx.save();
  ctx.translate(cx - w * 0.2, cy);
  ctx.rotate(-0.42);
  ctx.fillStyle = hiCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.21, h * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right yarn leg (/)
  ctx.save();
  ctx.translate(cx + w * 0.2, cy);
  ctx.rotate(0.42);
  ctx.fillStyle = mainCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.21, h * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRibStitch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  hex: string,
  shade: number,
  isValley: boolean
) {
  const rgb = hexToRgb(hex);
  const col = shadeRgb(rgb, isValley ? shade * 0.8 : shade * 1.04);
  const ridge = shadeRgb(rgb, isValley ? shade * 0.92 : Math.min(1.22, shade * 1.16));

  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.44, cy - h * 0.48, w * 0.88, h * 0.96, w * 0.22);
  ctx.fill();

  ctx.fillStyle = ridge;
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.08, cy, w * 0.16, h * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMicroPixelMatrix(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  cell: number,
  grid: string[],
  palette: KnitPalette
) {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hex = resolveGlyphHex(grid[r][c], palette);
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(ox + c * cell, oy + r * cell, Math.max(1, cell - 0.15), Math.max(1, cell - 0.15));
    }
  }
}

export function renderMotifPreviewCanvas(
  canvas: HTMLCanvasElement,
  motif: KnitMotif,
  palette: KnitPalette
) {
  const size = 40;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  // Soft yarn badge backing using darker contrast mix
  ctx.fillStyle = mixHex(palette.base, "#1E0713", 0.35);
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, 9);
  ctx.fill();

  const rows = motif.grid.length;
  const cols = motif.grid[0]?.length ?? 11;
  const pad = 6;
  const cell = Math.min((size - pad * 2) / cols, (size - pad * 2) / rows);
  const ox = (size - cols * cell) / 2;
  const oy = (size - rows * cell) / 2;
  drawMicroPixelMatrix(ctx, ox, oy, cell, motif.grid, palette);
}

function paintGridOnMatrix(
  target: (string | null)[][],
  grid: string[],
  startR: number,
  startC: number,
  palette: KnitPalette
) {
  const maxR = target.length;
  const maxC = target[0]?.length ?? 0;
  for (let r = 0; r < grid.length; r++) {
    const tr = startR + r;
    if (tr < 0 || tr >= maxR) continue;
    for (let c = 0; c < grid[r].length; c++) {
      const tc = startC + c;
      if (tc < 0 || tc >= maxC) continue;
      const hex = resolveGlyphHex(grid[r][c], palette);
      if (hex) {
        target[tr][tc] = hex;
      }
    }
  }
}

function paintPixelText(
  target: (string | null)[][],
  text: string,
  startR: number,
  centerC: number,
  hex: string
) {
  const chars = text.toUpperCase().split("");
  const totalWidth = chars.length * 4 - 1;
  let cursorC = Math.round(centerC - totalWidth / 2);

  for (const ch of chars) {
    const glyph = PIXEL_FONT_3X5[ch] ?? PIXEL_FONT_3X5[" "];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (glyph[r]?.[c] === "A") {
          const tr = startR + r;
          const tc = cursorC + c;
          if (target[tr]?.[tc] !== undefined) {
            target[tr][tc] = hex;
          }
        }
      }
    }
    cursorC += 4;
  }
}

export interface KnitRenderOptions {
  mode: GarmentMode;
  palette: KnitPalette;
  motif: KnitMotif;
  placement: MotifPlacement;
  bannerText: string;
}

export function renderDec3KnitCanvas(
  canvas: HTMLCanvasElement,
  options: KnitRenderOptions
) {
  const width = 480;
  const height = 430;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (options.mode === "sweater") {
    renderSweaterCanvas(ctx, width, height, options);
  } else {
    renderKambalCanvas(ctx, width, height, options);
  }
}

function renderSweaterCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  { palette, motif, placement }: KnitRenderOptions
) {
  const cols = 74;
  const rows = 58;
  const stitchW = 5.1;
  const stitchH = 5.4;
  const originX = (width - cols * stitchW) / 2;
  const originY = 74;

  // Ambient soft ground glow under hanging sweater
  const floorShadow = ctx.createRadialGradient(
    width / 2,
    height - 32,
    18,
    width / 2,
    height - 32,
    170
  );
  floorShadow.addColorStop(0, "rgba(0,0,0,0.46)");
  floorShadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = floorShadow;
  ctx.fillRect(0, height - 80, width, 80);

  // Brass wire hanger hook + warm wooden hanger bar inside neckline
  ctx.save();
  const hookX = width / 2;
  const hookY = 16;
  const brassGrad = ctx.createLinearGradient(hookX - 18, hookY, hookX + 18, hookY + 52);
  brassGrad.addColorStop(0, "#F6DA81");
  brassGrad.addColorStop(0.55, "#CE9A32");
  brassGrad.addColorStop(1, "#8D6014");

  ctx.strokeStyle = brassGrad;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(hookX, hookY + 11, 10, Math.PI * 0.92, Math.PI * 0.12);
  ctx.lineTo(hookX + 0.5, hookY + 35);
  ctx.stroke();

  const woodGrad = ctx.createLinearGradient(hookX - 65, 56, hookX + 65, 76);
  woodGrad.addColorStop(0, "#9E6D43");
  woodGrad.addColorStop(0.5, "#CFA074");
  woodGrad.addColorStop(1, "#8A5B34");
  ctx.strokeStyle = woodGrad;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(hookX - 58, 72);
  ctx.quadraticCurveTo(hookX, 49, hookX + 58, 72);
  ctx.stroke();
  ctx.restore();

  // Dark inner neck scoop backing
  ctx.fillStyle = "#16040D";
  ctx.beginPath();
  ctx.ellipse(width / 2, originY + 12, 44, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Build yarn color matrix for torso (cols 19..54, rows 0..56) and sleeve pattern matrix
  const pattern: (string | null)[][] = Array.from({ length: rows }, () =>
    Array<string | null>(cols).fill(null)
  );

  // Fair Isle upper chest diamond + dot yoke rows
  for (let c = 16; c < cols - 16; c++) {
    if (c % 2 === 0) pattern[8][c] = palette.accent;
    if (c % 4 === 1) pattern[10][c] = palette.contrast;
    if (c % 4 === 3) pattern[10][c] = palette.leaf;
    if (c % 2 === 0) pattern[12][c] = palette.accent;
  }

  // Fair Isle lower hem mini motif band
  const miniW = motif.grid[0]?.length ?? 11;
  for (let startC = 19; startC <= cols - 28; startC += miniW + 2) {
    paintGridOnMatrix(pattern, motif.grid, 39, startC, palette);
  }
  for (let c = 18; c < cols - 18; c++) {
    if (c % 2 === 0) pattern[50][c] = palette.accent;
  }

  // Central pattern vs All-over motifs
  if (placement === "big-centre") {
    const hero = motif.heroGrid ?? motif.grid;
    const hRows = hero.length;
    const hCols = hero[0]?.length ?? 11;
    const startR = Math.max(14, Math.round(25 - hRows / 2));
    const startC = Math.round(cols / 2 - hCols / 2);
    paintGridOnMatrix(pattern, hero, startR, startC, palette);

    // Subtle delicate snowflakes / confetti dots around chest
    const confettiCoords: [number, number][] = [
      [15, 22], [17, 50], [22, 20], [26, 52], [32, 21], [34, 51],
    ];
    for (const [cr, cc] of confettiCoords) {
      if (pattern[cr]?.[cc] === null) pattern[cr][cc] = palette.accent;
    }
  } else {
    const stepC = miniW + 3;
    const stepR = (motif.grid.length || 10) + 2;
    for (let r = 14; r <= 34; r += stepR) {
      const shift = Math.floor((r - 14) / stepR) % 2 === 1 ? Math.floor(stepC / 2) : 0;
      for (let c = 19 + shift; c <= cols - 28; c += stepC) {
        paintGridOnMatrix(pattern, motif.grid, r, c, palette);
      }
    }
  }

  // Helper: torso mask and cell drawing
  const torsoMinC = 18;
  const torsoMaxC = cols - 19; // inclusive
  const collarCenter = (cols - 1) / 2;

  // Draw Left & Right Sleeves flared naturally from sloped shoulders
  const renderSleeve = (side: -1 | 1) => {
    const sCols = 13;
    const sRows = 45;
    const shoulderX =
      side === -1
        ? originX + (torsoMinC + 2) * stitchW
        : originX + (torsoMaxC - 1) * stitchW;
    const shoulderY = originY + 4 * stitchH;

    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(side * 0.34);

    for (let r = 0; r < sRows; r++) {
      const taper = r > 37 ? 2 : Math.floor((r / sRows) * 2.5);
      const activeCols = sCols - taper;
      const isCuff = r >= 39;
      for (let c = 0; c < activeCols; c++) {
        const localX = side === -1 ? -(c + 0.5) * stitchW : (c + 0.5) * stitchW;
        const localY = (r + 0.5) * stitchH;

        let color = isCuff ? palette.rib : palette.base;
        if (!isCuff) {
          if (r === 2 && c % 2 === 0) color = palette.accent;
          else if (r === 4 && c % 3 === 1) color = palette.contrast;
          else if (r === 36 && c % 2 === 0) color = palette.accent;
          else if ((r === 16 || r === 26) && c === 5) color = palette.accent;
          else if (r === 33 && (c === 3 || c === 7)) color = palette.contrast;
        }

        // Cylindrical 3D sleeve shading
        const radialNorm = Math.abs(c / activeCols - 0.5) * 2;
        const shade = Math.max(0.76, 1.06 - radialNorm * 0.2 - (r / sRows) * 0.08);
        if (isCuff) {
          drawRibStitch(ctx, localX, localY, stitchW, stitchH, color, shade, c % 2 === 1);
        } else {
          drawVStitch(ctx, localX, localY, stitchW, stitchH, color, shade);
        }
      }
    }
    ctx.restore();
  };

  renderSleeve(-1);
  renderSleeve(1);

  // Draw Main Torso Stitches
  for (let r = 0; r < rows; r++) {
    // Rounded shoulder drop on rows 0..7
    const shoulderInset = r < 7 ? Math.max(0, 7 - r) : 0;
    const cStart = torsoMinC + shoulderInset;
    const cEnd = torsoMaxC - shoulderInset;

    for (let c = cStart; c <= cEnd; c++) {
      // Neck scoop cutout at top center
      const distCenter = Math.abs(c - collarCenter);
      const collarRadiusX = 8.4;
      const collarDepth = 5.4;
      const normY = r / collarDepth;
      const normX = distCenter / collarRadiusX;

      const inNeckHole = r < collarDepth && normX * normX + (1 - normY) * 0.25 < 0.72 && r < 4;
      if (inNeckHole) continue;

      const isCollarRib =
        r <= 6 &&
        normX * normX + (r / 7) * (r / 7) <= 1.25 &&
        normX >= 0.48;
      const isHemRib = r >= rows - 6;

      const cx = originX + (c + 0.5) * stitchW;
      const cy = originY + (r + 0.5) * stitchH;

      // Cylindrical lighting across chest + soft bottom shade
      const chestDist = Math.abs((c - torsoMinC) / (torsoMaxC - torsoMinC) - 0.5) * 2;
      const vertShade = r > rows - 8 ? 0.93 : r < 10 ? 0.97 : 1.03;
      const shade = Math.max(0.76, (1.07 - chestDist * 0.19) * vertShade);

      if (isCollarRib || isHemRib) {
        drawRibStitch(ctx, cx, cy, stitchW, stitchH, palette.rib, shade, c % 2 === 1);
      } else {
        const yarnHex = pattern[r][c] ?? palette.base;
        drawVStitch(ctx, cx, cy, stitchW, stitchH, yarnHex, shade);
      }
    }
  }
}

function renderKambalCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  { palette, motif, placement, bannerText }: KnitRenderOptions
) {
  const cols = 60;
  const rows = 54;
  const stitchW = 5.4;
  const stitchH = 5.6;
  const originX = (width - cols * stitchW) / 2;
  const originY = 58;

  // Ambient drop shadow behind hanging tapestry
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.roundRect(originX + 6, originY + 10, cols * stitchW - 12, rows * stitchH - 8, 12);
  ctx.fill();

  // Polished Brass Curtain Rod & Finials across top
  const rodY = 44;
  const rodLeft = originX - 24;
  const rodRight = originX + cols * stitchW + 24;
  const rodGrad = ctx.createLinearGradient(rodLeft, rodY - 6, rodLeft, rodY + 6);
  rodGrad.addColorStop(0, "#FCE592");
  rodGrad.addColorStop(0.5, "#C78E26");
  rodGrad.addColorStop(1, "#7F530C");

  // Hanging fabric sleeve tab behind rod
  ctx.fillStyle = mixHex(palette.rib, "#1A050F", 0.35);
  ctx.beginPath();
  ctx.roundRect(originX + 18, rodY - 12, cols * stitchW - 36, 20, 8);
  ctx.fill();

  ctx.fillStyle = rodGrad;
  ctx.beginPath();
  ctx.roundRect(rodLeft, rodY - 5, rodRight - rodLeft, 10, 5);
  ctx.fill();

  // Left & Right Brass Finial Spheres
  for (const fx of [rodLeft - 4, rodRight + 4]) {
    const ballGrad = ctx.createRadialGradient(fx - 4, rodY - 4, 2, fx, rodY, 13);
    ballGrad.addColorStop(0, "#FFF5C0");
    ballGrad.addColorStop(0.45, "#DEB147");
    ballGrad.addColorStop(1, "#7C510D");
    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(fx, rodY, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Build Phool Wala Kambal jacquard matrix
  const pattern: (string | null)[][] = Array.from({ length: rows }, () =>
    Array<string | null>(cols).fill(null)
  );

  // Dotted fair isle inner frame border (rows 4 & 47)
  for (let c = 4; c < cols - 4; c++) {
    if (c % 2 === 0) {
      pattern[3][c] = palette.accent;
      pattern[12][c] = palette.accent;
      pattern[rows - 5][c] = palette.accent;
    }
  }

  // Pixel Banner Text across upper strip (rows 5..9)
  const cleanBanner = (bannerText || "+1000 AURA").slice(0, 12);
  paintPixelText(pattern, cleanBanner, 6, cols / 2, palette.accent);

  // Rich floral blossoms (Phool) + leaves around chosen Motif!
  const miniRose = [
    "..CCC..",
    ".CAACC.",
    "CCACACC",
    ".CCCCC.",
    ".L.L.L.",
    "..LLL..",
  ];

  if (placement === "big-centre") {
    // Corner roses + center hero motif
    paintGridOnMatrix(pattern, miniRose, 15, 7, palette);
    paintGridOnMatrix(pattern, miniRose, 15, cols - 14, palette);
    paintGridOnMatrix(pattern, miniRose, 37, 7, palette);
    paintGridOnMatrix(pattern, miniRose, 37, cols - 14, palette);

    const hero = motif.heroGrid ?? motif.grid;
    const startR = Math.round(30 - hero.length / 2);
    const startC = Math.round(cols / 2 - (hero[0]?.length ?? 11) / 2);
    paintGridOnMatrix(pattern, hero, startR, startC, palette);

    // Extra floral petals & leaf sprinkles
    const leaves: [number, number][] = [
      [18, 20], [18, 39], [28, 8], [28, 51], [41, 21], [41, 38],
    ];
    for (const [lr, lc] of leaves) {
      pattern[lr][lc] = palette.leaf;
      pattern[lr][lc + 1] = palette.leaf;
      pattern[lr - 1][lc] = palette.accent;
    }
  } else {
    // Alternating Phool (Rose) & Chosen Motif across full blanket
    const mW = motif.grid[0]?.length ?? 11;
    const stepC = Math.max(13, mW + 3);
    let idx = 0;
    for (let r = 15; r <= 36; r += 12) {
      for (let c = 6; c <= cols - 16; c += stepC) {
        if (idx % 2 === 0) {
          paintGridOnMatrix(pattern, motif.grid, r, c, palette);
        } else {
          paintGridOnMatrix(pattern, miniRose, r + 2, c + 2, palette);
        }
        idx++;
      }
    }
  }

  // Draw Kambal stitches with soft wavy curtain bottom drape
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Gentle draped scalloped hem on last 3 rows
      const waveOffset = Math.round(Math.sin((c / cols) * Math.PI * 3.5) * 1.3);
      if (r > rows - 3 + waveOffset) continue;

      const isBorder =
        c < 3 ||
        c >= cols - 3 ||
        r < 2 ||
        r >= rows - 4 + waveOffset;

      const cx = originX + (c + 0.5) * stitchW;
      const cy = originY + (r + 0.5) * stitchH;

      // Subtle vertical blanket fold highlights
      const foldWave = Math.sin((c / cols) * Math.PI * 5) * 0.06;
      const edgeShade = (c < 4 || c > cols - 5) ? 0.9 : 1.0;
      const shade = Math.max(0.78, Math.min(1.12, (0.98 + foldWave) * edgeShade));

      if (isBorder) {
        drawRibStitch(ctx, cx, cy, stitchW, stitchH, palette.rib, shade, c % 2 === 1);
      } else {
        const yarnHex = pattern[r][c] ?? palette.base;
        drawVStitch(ctx, cx, cy, stitchW, stitchH, yarnHex, shade);
      }
    }
  }

  // Render floating shadow height calibration hint to match canvas height cleanly
  void height;
}
