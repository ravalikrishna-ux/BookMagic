export interface SiteThemeColors {
  paper: string;
  card: string;
  ink: string;
  accent: string;
  sage: string;
  gold: string;
}

export interface SiteThemePreset {
  id: string;
  name: string;
  tagline: string;
  vibe: string;
  isDark?: boolean;
  colors: SiteThemeColors;
}

export const SITE_THEME_STORAGE_KEY = "bookmagic_site_theme_v1";

export const SITE_THEME_PRESETS: SiteThemePreset[] = [
  {
    id: "heirloom-terracotta",
    name: "Heirloom Terracotta",
    tagline: "Warm cotton paper, burnt sienna & forest sage",
    vibe: "Original Default",
    colors: {
      paper: "#FAF6EE",
      card: "#FFFDF9",
      ink: "#1F242B",
      accent: "#C8553D",
      sage: "#3F6658",
      gold: "#B88A3E",
    },
  },
  {
    id: "rosewood-champagne",
    name: "Rosewood & Champagne",
    tagline: "Soft alabaster vellum, claret rose & antique brass",
    vibe: "Romantic Literary",
    colors: {
      paper: "#FCF8F6",
      card: "#FFFFFF",
      ink: "#261D20",
      accent: "#9E3B4E",
      sage: "#486A5E",
      gold: "#B68B4C",
    },
  },
  {
    id: "botanical-linen",
    name: "Botanical Linen",
    tagline: "Unbleached flax paper, pressed olive & warm clay",
    vibe: "Organic & Earthy",
    colors: {
      paper: "#F5F3EA",
      card: "#FCFBF7",
      ink: "#212722",
      accent: "#46634B",
      sage: "#7D5A44",
      gold: "#A8843E",
    },
  },
  {
    id: "parisian-bookshop",
    name: "Parisian Bookshop",
    tagline: "Ivory parchment, bookcloth navy & burgundy ribbon",
    vibe: "Classic Editorial",
    colors: {
      paper: "#FAF8F3",
      card: "#FFFFFF",
      ink: "#1A2332",
      accent: "#24426B",
      sage: "#8F394C",
      gold: "#B5893A",
    },
  },
  {
    id: "sunlit-apricot",
    name: "Sunlit Apricot & Espresso",
    tagline: "Golden morning cream, roasted sienna & deep espresso",
    vibe: "Warm & Inviting",
    colors: {
      paper: "#FDF6EE",
      card: "#FFFEFB",
      ink: "#281D18",
      accent: "#C45B33",
      sage: "#4E6E58",
      gold: "#C28E36",
    },
  },
  {
    id: "coastal-fjord",
    name: "Coastal Fjord & Rust",
    tagline: "Crisp mist paper, deep slate teal & warm terracotta",
    vibe: "Calm & Modern",
    colors: {
      paper: "#F4F7F7",
      card: "#FFFFFF",
      ink: "#1C282E",
      accent: "#2B616D",
      sage: "#B85A44",
      gold: "#A68346",
    },
  },
  {
    id: "mulberry-stationery",
    name: "Mulberry Stationery",
    tagline: "Blush cotton rag, deep berry ink & brushed rose-gold",
    vibe: "Intimate Keepsake",
    colors: {
      paper: "#FBF4F4",
      card: "#FFFCFC",
      ink: "#291D21",
      accent: "#843248",
      sage: "#436459",
      gold: "#B27F52",
    },
  },
  {
    id: "candlelit-library",
    name: "Candlelit Library",
    tagline: "Deep walnut leather, warm parchment ink & burnished brass",
    vibe: "Evening Dark Mode",
    isDark: true,
    colors: {
      paper: "#181412",
      card: "#231D1A",
      ink: "#F4EDE2",
      accent: "#D97745",
      sage: "#6FA38B",
      gold: "#D4A857",
    },
  },
];

export const QUICK_SURFACE_SWATCHES: {
  label: string;
  paper: string;
  card: string;
  ink: string;
  isDark?: boolean;
}[] = [
  { label: "Warm Cream", paper: "#FAF6EE", card: "#FFFDF9", ink: "#1F242B" },
  { label: "Alabaster Rose", paper: "#FCF8F6", card: "#FFFFFF", ink: "#261D20" },
  { label: "Raw Linen", paper: "#F5F3EA", card: "#FCFBF7", ink: "#212722" },
  { label: "Ivory Vellum", paper: "#FAF8F3", card: "#FFFFFF", ink: "#1A2332" },
  { label: "Mist Paper", paper: "#F4F7F7", card: "#FFFFFF", ink: "#1C282E" },
  {
    label: "Walnut Dark",
    paper: "#181412",
    card: "#231D1A",
    ink: "#F4EDE2",
    isDark: true,
  },
];

export const QUICK_ACCENT_SWATCHES: {
  label: string;
  accent: string;
  sage: string;
  gold: string;
}[] = [
  { label: "Terracotta", accent: "#C8553D", sage: "#3F6658", gold: "#B88A3E" },
  { label: "Rosewood", accent: "#9E3B4E", sage: "#486A5E", gold: "#B68B4C" },
  { label: "Pressed Olive", accent: "#46634B", sage: "#7D5A44", gold: "#A8843E" },
  { label: "Bookcloth Navy", accent: "#24426B", sage: "#8F394C", gold: "#B5893A" },
  { label: "Fjord Teal", accent: "#2B616D", sage: "#B85A44", gold: "#A68346" },
  { label: "Mulberry", accent: "#843248", sage: "#436459", gold: "#B27F52" },
  { label: "Burnished Amber", accent: "#D97745", sage: "#588B76", gold: "#CFA352" },
];

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || "").replace("#", "").trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16) || 0,
      g: parseInt(clean.slice(2, 4), 16) || 0,
      b: parseInt(clean.slice(4, 6), 16) || 0,
    };
  }
  return { r: 31, g: 36, b: 43 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const [rs, gs, bs] = [r / 255, g / 255, b / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkSurface(paperHex: string): boolean {
  return getRelativeLuminance(paperHex) < 0.22;
}

export function computeDerivedThemeVars(
  colors: SiteThemeColors
): Record<string, string> {
  const dark = isDarkSurface(colors.paper);
  const inkRgb = hexToRgb(colors.ink);

  const linen = dark
    ? mixHex(colors.paper, "#FFFFFF", 0.08)
    : mixHex(colors.paper, colors.ink, 0.06);
  const inset = dark
    ? mixHex(colors.card, "#FFFFFF", 0.06)
    : mixHex(colors.paper, colors.ink, 0.035);

  const inkMuted = mixHex(colors.ink, colors.paper, dark ? 0.28 : 0.34);
  const inkSubtle = mixHex(colors.ink, colors.paper, dark ? 0.44 : 0.5);

  const accentHover = dark
    ? mixHex(colors.accent, "#FFFFFF", 0.14)
    : mixHex(colors.accent, "#000000", 0.14);
  const accentSoft = mixHex(colors.card, colors.accent, dark ? 0.22 : 0.12);
  const sageSoft = mixHex(colors.card, colors.sage, dark ? 0.22 : 0.12);
  const goldSoft = mixHex(colors.card, colors.gold, dark ? 0.22 : 0.15);

  // Pick crisp button foreground based on accent luminance
  const onAccent =
    getRelativeLuminance(colors.accent) > 0.42 ? "#181412" : "#FFFDF9";

  const borderAlpha = dark ? 0.16 : 0.11;
  const borderStrongAlpha = dark ? 0.28 : 0.2;

  return {
    "--bg-paper": colors.paper,
    "--bg-linen": linen,
    "--bg-card": colors.card,
    "--bg-inset": inset,
    "--ink": colors.ink,
    "--ink-muted": inkMuted,
    "--ink-subtle": inkSubtle,
    "--accent": colors.accent,
    "--accent-hover": accentHover,
    "--accent-soft": accentSoft,
    "--on-accent": onAccent,
    "--sage": colors.sage,
    "--sage-soft": sageSoft,
    "--gold": colors.gold,
    "--gold-soft": goldSoft,
    "--border": `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, ${borderAlpha})`,
    "--border-strong": `rgba(${inkRgb.r}, ${inkRgb.g}, ${inkRgb.b}, ${borderStrongAlpha})`,
  };
}

export function applyThemeToDocument(colors: SiteThemeColors): void {
  if (typeof document === "undefined") return;
  const vars = computeDerivedThemeVars(colors);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
  root.dataset.themeMode = isDarkSurface(colors.paper) ? "dark" : "light";
}

export function buildCssVariablesSnippet(
  colors: SiteThemeColors,
  themeName = "Custom Theme"
): string {
  const vars = computeDerivedThemeVars(colors);
  const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`);
  return `/* BookMagic Website Theme — ${themeName} */\n:root {\n${lines.join("\n")}\n}`;
}
