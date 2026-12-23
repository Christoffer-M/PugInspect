import { getQualityColor } from "@repo/ui";

export const OK = "#4ade80";
export const WARN = "#f4a50e";
export const DIM = "#8a96aa";
export const MUTED = "#6b7590";
export const GOLD = "#d9ab52";

/** The in-game rare blue and epic purple fall under 4.5:1 as small text on the
 *  navy gear rows, so item names use a lighter shade of each. */
const QUALITY_TEXT_COLORS: Record<string, string> = {
  RARE: "#4aa3ff",
  EPIC: "#c08bff",
};

/** Item quality as a text colour. Icon borders keep getQualityColor. */
export function qualityTextColor(quality?: string | null): string {
  return QUALITY_TEXT_COLORS[quality?.toUpperCase() ?? ""] ?? getQualityColor(quality);
}
