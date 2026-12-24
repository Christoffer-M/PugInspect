import type { ForeverGearItemData } from "../../queries/forever-character";
import { slotLabel } from "./foreverName";

/** The game's character panel: two columns with the character between them,
 *  weapons underneath. */
export const LEFT_SLOTS = ["HEAD", "NECK", "SHOULDER", "BACK", "CHEST", "SHIRT", "TABARD", "WRIST"];
export const RIGHT_SLOTS = ["HANDS", "WAIST", "LEGS", "FEET", "FINGER_1", "FINGER_2", "TRINKET_1", "TRINKET_2"];
const WEAPON_SLOTS = ["MAIN_HAND", "OFF_HAND", "RANGED"];

export const isCosmetic = (slot: string) => slot === "SHIRT" || slot === "TABARD";

/** The weapon row, without the off hand when a two-hander leaves it empty. */
export function weaponSlots(gear: { items: { slot: string }[]; twoHanded: boolean }): string[] {
  const hidden = gear.twoHanded && !gear.items.some((i) => i.slot === "OFF_HAND");
  return hidden ? WEAPON_SLOTS.filter((slot) => slot !== "OFF_HAND") : WEAPON_SLOTS;
}

export const isBare = (item: Pick<ForeverGearItemData, "enchantable" | "enchant">) => item.enchantable && !item.enchant;

/** The slots with the lowest item levels, lowest first, slots on the same level
 *  together. Empty when every known item is on the same level. */
export function weakestSlots(
  items: Pick<ForeverGearItemData, "slot" | "itemLevel">[],
  groups = 3,
): { itemLevel: number; slots: string[] }[] {
  const byLevel = new Map<number, string[]>();
  for (const { slot, itemLevel } of items) {
    if (itemLevel != null) byLevel.set(itemLevel, [...(byLevel.get(itemLevel) ?? []), slotLabel(slot)]);
  }
  const sorted = [...byLevel].sort(([a], [b]) => a - b).map(([itemLevel, slots]) => ({ itemLevel, slots }));
  // The highest level is what the others are weak against, never itself an upgrade.
  return sorted.slice(0, Math.min(groups, sorted.length - 1));
}

/** "Battlegear of Valor (2/8)" once per set with two or more pieces on. A
 *  single piece gives no bonus. */
export function wornSets(items: { tooltip: { set?: string | null } }[]): string[] {
  const sets = items.flatMap((i) => (i.tooltip.set ? [i.tooltip.set] : []));
  return [...new Set(sets.filter((set, i) => sets.indexOf(set) !== i))];
}
