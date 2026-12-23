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
