export function getParseColor(percent: number | null | undefined): string {
  if (percent == null) return "#5e6a82";
  if (percent < 25) return "#7a8290";
  if (percent < 50) return "#4ade80";
  if (percent < 75) return "#4d93ff";
  if (percent < 95) return "#b072f0";
  if (percent < 99) return "#ff8a3d";
  if (percent < 100) return "#ff6fae";
  return "#ffd34d";
}

export const CLASS_COLORS: Record<string, string> = {
  "death knight": "#C41E3A",
  "demon hunter": "#A330C9",
  druid: "#FF7C0A",
  evoker: "#33937F",
  hunter: "#AAD372",
  mage: "#3FC7EB",
  monk: "#00FF98",
  paladin: "#F48CBA",
  priest: "#FFFFFF",
  rogue: "#FFF468",
  shaman: "#0070DD",
  warlock: "#8788EE",
  warrior: "#C69B3A",
};

export function getClassColor(className?: string | null): string {
  if (!className) return "#8a96aa";
  return CLASS_COLORS[className.toLowerCase()] ?? "#8a96aa";
}

/** In-game WoW item quality colors, keyed by the API's quality type token. Keep
 *  them exact: players recognise these. Text drawn *on* one picks its color with
 *  getTextColorOn, as RARE and EPIC are too dark for dark text and most of the
 *  rest too light for white. apps/frontend/src/util/qualityColors.test.ts checks
 *  the contrast of every use. */
export const WOW_QUALITY_COLORS: Record<string, string> = {
  POOR: "#9d9d9d",
  COMMON: "#ffffff",
  UNCOMMON: "#1eff00",
  RARE: "#0070dd",
  EPIC: "#a335ee",
  LEGENDARY: "#ff8000",
  ARTIFACT: "#e6cc80",
  HEIRLOOM: "#00ccff",
};

export function getQualityColor(quality?: string | null): string {
  if (!quality) return "#8a96aa";
  return WOW_QUALITY_COLORS[quality.toUpperCase()] ?? "#8a96aa";
}

/** WCAG 2.x relative luminance of a #rrggbb color. */
function relativeLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(n >> 16) +
    0.7152 * channel((n >> 8) & 0xff) +
    0.0722 * channel(n & 0xff)
  );
}

/** WCAG 2.x contrast ratio (1–21) between two #rrggbb colors. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Text color for a label drawn on top of `background`: page-dark or white,
 *  whichever contrasts more. */
export function getTextColorOn(background: string): string {
  const dark = "#060b16";
  const light = "#ffffff";
  return contrastRatio(dark, background) >= contrastRatio(light, background)
    ? dark
    : light;
}

export const RAID_DIFFICULTY_COLORS = {
  normal: "#22c55e",
  heroic: "#3b82f6",
  mythic: "#f4a50e",
} as const;

export const ROLE_COLORS: Record<string, string> = {
  TANK: "#3b82f6",
  HEALER: "#22c55e",
  DPS: "#f4a50e",
};

/** WoW region accent colours. Shared so the public stats page and the internal
 *  telemetry view can't drift apart on what "eu" looks like. */
export const REGION_COLORS: Record<string, string> = {
  eu: "#8b7cf6",
  us: "#22d3ee",
  kr: "#4ade80",
  tw: "#fb923c",
  cn: "#f472b6",
};

export function getRegionColor(region?: string | null): string {
  if (!region) return "#8a96aa";
  return REGION_COLORS[region.toLowerCase()] ?? "#8a96aa";
}
