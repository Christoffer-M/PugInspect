import { getQualityColor } from "@repo/ui";

export const OK = "#4ade80";
export const WARN = "#f4a50e";
export const DIM = "#8a96aa";
export const MUTED = "#6b7590";
export const GOLD = "#d9ab52";

/** SEASON-CONFIG: GearScore points per colour tier. TacoTip uses 200 for
 *  Forever's level 60 gear; a higher level cap would need a wider bracket. */
const GEAR_SCORE_BRACKET = 200;

/** TacoTip's tiers, in shades that read on the navy card. */
const GEAR_SCORE_TIERS = [
  { label: "Trash", color: "#9aa2b0" },
  { label: "Common", color: "#ffffff" },
  { label: "Uncommon", color: "#4ade80" },
  { label: "Superior", color: "#4aa3ff" },
  { label: "Epic", color: "#c08bff" },
  { label: "Legendary", color: "#ffa01a" },
  { label: "Artifact", color: "#ff7a7a" },
];

/** A character's GearScore tier. A bracket's top score still belongs to it
 *  (800 is Superior, 801 Epic), as in the addon. */
export function gearScoreTier(score: number): { label: string; color: string } {
  const index = Math.ceil(score / GEAR_SCORE_BRACKET) - 1;
  return GEAR_SCORE_TIERS[Math.min(Math.max(index, 0), GEAR_SCORE_TIERS.length - 1)]!;
}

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
