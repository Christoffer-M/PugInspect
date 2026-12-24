import type { ForeverCharacterData } from "../../queries/forever-character";
import { gearScoreTier, MUTED } from "./colors";

export type HeaderStat = { value: string; color?: string };

type GearTotals = Pick<
  NonNullable<ForeverCharacterData["gear"]>,
  "itemLevel" | "gearScore" | "itemLevelCount" | "filledSlots"
>;

/**
 * The header's item level and GearScore. Not every item's level can be found:
 * then the average reads as approximate ("~64") and GearScore, a sum, as a
 * minimum ("739+").
 */
export function headerStats(gear: GearTotals | null | undefined): { itemLevel: HeaderStat; gearScore: HeaderStat } {
  if (!gear || gear.itemLevel == null || gear.gearScore == null) {
    const unknown = { value: "–", color: MUTED };
    return { itemLevel: unknown, gearScore: unknown };
  }
  const partial = gear.itemLevelCount < gear.filledSlots;
  // Rounded, as when inspecting someone in game (59.63 reads 60 there).
  const level = Math.round(gear.itemLevel);
  return {
    itemLevel: { value: partial ? `~${level}` : String(level) },
    gearScore: {
      value: partial ? `${gear.gearScore}+` : String(gear.gearScore),
      color: gearScoreTier(gear.gearScore).color,
    },
  };
}

/** How GearScore is worked out (gearScore.ts in the backend), in plain words. */
export function gearScoreTip(gear: GearTotals | null | undefined, className: string | null | undefined): string {
  const parts = [
    "The total of every equipped item's points for item level, quality and slot. Two-handers count double, enchants don't count.",
  ];
  if (className?.toLowerCase() === "hunter") parts.push("For hunters, the ranged weapon counts for more and melee for less.");
  parts.push("Same formula as the TacoTip addon.");
  if (gear && gear.itemLevelCount < gear.filledSlots) {
    parts.push(`Only ${gear.itemLevelCount} of ${gear.filledSlots} items have a known level, so the real score may be higher.`);
  }
  return parts.join(" ");
}

export function gapsTip(level: number, levelCap: number): string {
  const tip =
    "What this character still has to fix to be raid ready. Each slot that can be enchanted but isn't counts as one gap. See Raid readiness below for the list.";
  return level < levelCap ? `${tip} Orange even at 0 until level ${levelCap}.` : tip;
}
