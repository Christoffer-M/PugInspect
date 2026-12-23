import type { ForeverCharacterData } from "../../queries/forever-character";
import { gearScoreTier, MUTED } from "./colors";

export type HeaderStat = { value: string; note: string; color?: string };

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
    const unknown = { value: "–", note: gear?.filledSlots === 0 ? "nothing equipped" : "not available", color: MUTED };
    return { itemLevel: unknown, gearScore: unknown };
  }
  const partial = gear.itemLevelCount < gear.filledSlots;
  // Rounded down, as the game and the addon show it.
  const level = Math.floor(gear.itemLevel);
  const tier = gearScoreTier(gear.gearScore);
  return {
    itemLevel: {
      value: partial ? `~${level}` : String(level),
      note: partial ? `${gear.itemLevelCount} of ${gear.filledSlots} items` : `${gear.filledSlots} items, average`,
    },
    gearScore: {
      value: partial ? `${gear.gearScore}+` : String(gear.gearScore),
      note: partial ? "at least" : `${tier.label} tier`,
      color: tier.color,
    },
  };
}
