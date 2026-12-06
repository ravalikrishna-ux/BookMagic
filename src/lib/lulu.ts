export type LuluTrimId = "square_85" | "small_square_75" | "us_letter" | "small_landscape";
export type LuluBindingId = "CW" | "SS" | "PB" | "DJ";
export type LuluColorQualityId = "PRE" | "STD";
export type LuluFinishId = "G" | "M";
export type LuluLinenColorId = "N" | "K" | "G" | "R" | "T" | "F";
export type LuluFoilStampId = "G" | "B" | "W";
export type LuluShippingLevel =
  | "MAIL"
  | "PRIORITY_MAIL"
  | "GROUND_HD"
  | "EXPEDITED"
  | "EXPRESS";

export interface LuluPrintConfig {
  trim: LuluTrimId;
  binding: LuluBindingId;
  colorQuality: LuluColorQualityId;
  finish: LuluFinishId;
  linenColor: LuluLinenColorId;
  foilStamp: LuluFoilStampId;
  quantity: number;
}

export interface LuluTrimSpec {
  id: LuluTrimId;
  code: string;
  label: string;
  dimensionsLabel: string;
  widthIn: number;
  heightIn: number;
  recommendedFor: string;
}

export interface LuluBindingSpec {
  id: LuluBindingId;
  label: string;
  minPages: number;
  maxPages: number;
  pageMultiple: number;
  productionDays: string;
  coverWrapIn: number; // extra wrap/bleed around each outer edge of cover PDF
  spineBoardAddIn: number; // extra hardcover board spine thickness
  description: string;
}

export const LULU_TRIMS: LuluTrimSpec[] = [
  {
    id: "square_85",
    code: "0850X0850",
    label: "Square Picture Book",
    dimensionsLabel: '8.5 × 8.5 in (216 × 216 mm)',
    widthIn: 8.5,
    heightIn: 8.5,
    recommendedFor: "Classic children's picture book format",
  },
  {
    id: "small_square_75",
    code: "0750X0750",
    label: "Small Square",
    dimensionsLabel: '7.5 × 7.5 in (190 × 190 mm)',
    widthIn: 7.5,
    heightIn: 7.5,
    recommendedFor: "Cozy toddler-hand square edition",
  },
  {
    id: "us_letter",
    code: "0850X1100",
    label: "US Letter Portrait",
    dimensionsLabel: '8.5 × 11 in (216 × 279 mm)',
    widthIn: 8.5,
    heightIn: 11,
    recommendedFor: "Large-format storybook & keepsake",
  },
  {
    id: "small_landscape",
    code: "0900X0700",
    label: "Small Landscape",
    dimensionsLabel: '9 × 7 in (229 × 178 mm)',
    widthIn: 9,
    heightIn: 7,
    recommendedFor: "Wide picture-book spreads",
  },
];

export const LULU_BINDINGS: LuluBindingSpec[] = [
  {
    id: "CW",
    label: "Hardcover Casewrap",
    minPages: 24,
    maxPages: 800,
    pageMultiple: 2,
    productionDays: "3–5 business days",
    coverWrapIn: 0.75,
    spineBoardAddIn: 0.25,
    description:
      "Full-color wrap around sturdy .088 binders board with white endsheets. Min 24 pages.",
  },
  {
    id: "SS",
    label: "Paperback Saddle Stitch",
    minPages: 4,
    maxPages: 48,
    pageMultiple: 4,
    productionDays: "3–5 business days",
    coverWrapIn: 0.125,
    spineBoardAddIn: 0,
    description:
      "Folded and stapled 100# cover booklet for shorter stories. Min 4 pages (multiples of 4).",
  },
  {
    id: "PB",
    label: "Paperback Perfect Bound",
    minPages: 32,
    maxPages: 800,
    pageMultiple: 2,
    productionDays: "3–5 business days",
    coverWrapIn: 0.125,
    spineBoardAddIn: 0,
    description:
      "Traditional glued 10 pt. paperback spine. Min 32 pages.",
  },
  {
    id: "DJ",
    label: "Hardcover Linen + Dust Jacket",
    minPages: 24,
    maxPages: 800,
    pageMultiple: 2,
    productionDays: "5 business days",
    coverWrapIn: 0.75,
    spineBoardAddIn: 0.25,
    description:
      "Collector linen hardcover with spine foil stamp & full-color dust jacket. Min 24 pages.",
  },
];

export const LULU_LINEN_COLORS: { id: LuluLinenColorId; label: string; hex: string }[] = [
  { id: "N", label: "Navy", hex: "#21324A" },
  { id: "K", label: "Black", hex: "#1E2022" },
  { id: "G", label: "Gray", hex: "#767B80" },
  { id: "R", label: "Red", hex: "#9E2A2B" },
  { id: "T", label: "Tan", hex: "#C2AA8A" },
  { id: "F", label: "Forest", hex: "#2E4D3D" },
];

export const LULU_FOIL_STAMPS: { id: LuluFoilStampId; label: string }[] = [
  { id: "G", label: "Gold Foil" },
  { id: "B", label: "Black Foil" },
  { id: "W", label: "White Foil" },
];

export const LULU_SHIPPING_LEVELS: {
  id: LuluShippingLevel;
  label: string;
  eta: string;
  estCostUsd: number;
}[] = [
  { id: "MAIL", label: "Standard Mail", eta: "7–12 business days", estCostUsd: 4.99 },
  { id: "PRIORITY_MAIL", label: "Priority Mail", eta: "4–7 business days", estCostUsd: 8.99 },
  { id: "GROUND_HD", label: "Ground Courier", eta: "4–6 business days", estCostUsd: 10.99 },
  { id: "EXPEDITED", label: "Expedited Air", eta: "2–4 business days", estCostUsd: 18.99 },
  { id: "EXPRESS", label: "Express Overnight", eta: "1–2 business days", estCostUsd: 29.99 },
];

export const DEFAULT_LULU_CONFIG: LuluPrintConfig = {
  trim: "square_85",
  binding: "CW",
  colorQuality: "PRE",
  finish: "M",
  linenColor: "N",
  foilStamp: "G",
  quantity: 1,
};

/**
 * Builds Lulu's 2026 Dotted POD Package ID:
 * <TRIM>.<COLOR>.<QUALITY>.<BINDING>.<PAPER>.<FINISH><LINEN><FOIL>
 * e.g. 0850X0850.FC.PRE.CW.080CW444.MXX
 */
export function buildPodPackageId(config: LuluPrintConfig): string {
  const trim = LULU_TRIMS.find((t) => t.id === config.trim) || LULU_TRIMS[0];
  const color = "FC"; // Full Color for illustrated children's books
  const quality = config.colorQuality; // PRE (Premium Color) or STD (Standard Color)
  const binding = config.binding; // CW, SS, PB, DJ
  const paper = quality === "PRE" ? "080CW444" : "060UW444"; // 80# Coated White vs 60# Uncoated White
  const finishCode =
    binding === "DJ"
      ? `${config.finish}${config.linenColor}${config.foilStamp}`
      : `${config.finish}XX`;

  return `${trim.code}.${color}.${quality}.${binding}.${paper}.${finishCode}`;
}

export interface ComputedLuluSpecs {
  podPackageId: string;
  trim: LuluTrimSpec;
  binding: LuluBindingSpec;
  paperLabel: string;
  bleedIn: number;
  interiorWidthIn: number;
  interiorHeightIn: number;
  naturalPageCount: number;
  finalPageCount: number;
  addedKeepsakePages: number;
  spineWidthIn: number;
  coverWidthIn: number;
  coverHeightIn: number;
  estimatedUnitCostUsd: number;
  meetsMinimumPages: boolean;
}

export function computeLuluSpecs(
  config: LuluPrintConfig,
  storySceneCount: number
): ComputedLuluSpecs {
  const trim = LULU_TRIMS.find((t) => t.id === config.trim) || LULU_TRIMS[0];
  const binding =
    LULU_BINDINGS.find((b) => b.id === config.binding) || LULU_BINDINGS[0];

  const bleedIn = 0.125;
  const interiorWidthIn = Number((trim.widthIn + bleedIn * 2).toFixed(3));
  const interiorHeightIn = Number((trim.heightIn + bleedIn * 2).toFixed(3));

  // Front matter (Half-Title, Imprint, Title, Dedication = 4 pages)
  // + 1 full-bleed illustration page per story scene (text overlaid on the art)
  // + Closing pages (Extraordinary Word + Colophon = 2 pages)
  const naturalPageCount = 4 + Math.max(1, storySceneCount) + 2;

  let finalPageCount = Math.max(naturalPageCount, binding.minPages);
  if (finalPageCount % binding.pageMultiple !== 0) {
    finalPageCount += binding.pageMultiple - (finalPageCount % binding.pageMultiple);
  }
  finalPageCount = Math.min(finalPageCount, binding.maxPages);

  const addedKeepsakePages = Math.max(0, finalPageCount - naturalPageCount);

  // Lulu spine thickness calculation (80# coated ~ 0.0029"/page, 60# uncoated ~ 0.00225"/page)
  const pageThickness = config.colorQuality === "PRE" ? 0.0029 : 0.00225;
  const spineWidthIn =
    binding.id === "SS"
      ? 0
      : Number(
          Math.max(
            binding.id === "CW" || binding.id === "DJ" ? 0.25 : 0.08,
            finalPageCount * pageThickness + binding.spineBoardAddIn
          ).toFixed(3)
        );

  const coverWidthIn = Number(
    (trim.widthIn * 2 + spineWidthIn + binding.coverWrapIn * 2).toFixed(3)
  );
  const coverHeightIn = Number(
    (trim.heightIn + binding.coverWrapIn * 2).toFixed(3)
  );

  // Transparent approximate Lulu unit print cost estimate (live API returns exact quote)
  const baseByBinding: Record<LuluBindingId, number> = {
    SS: 3.6,
    PB: 5.2,
    CW: 11.4,
    DJ: 15.8,
  };
  const perPageRate = config.colorQuality === "PRE" ? 0.17 : 0.09;
  const estimatedUnitCostUsd = Number(
    (baseByBinding[binding.id] + finalPageCount * perPageRate).toFixed(2)
  );

  return {
    podPackageId: buildPodPackageId(config),
    trim,
    binding,
    paperLabel:
      config.colorQuality === "PRE"
        ? "Premium Color • 80# White Coated"
        : "Standard Color • 60# White Uncoated",
    bleedIn,
    interiorWidthIn,
    interiorHeightIn,
    naturalPageCount,
    finalPageCount,
    addedKeepsakePages,
    spineWidthIn,
    coverWidthIn,
    coverHeightIn,
    estimatedUnitCostUsd,
    meetsMinimumPages: finalPageCount >= binding.minPages,
  };
}
