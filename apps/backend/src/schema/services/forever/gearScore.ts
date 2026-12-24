import type { ForeverEquippedItem } from "./model.js";

/**
 * GearScore as TacoTip's Forever build computes it (gearscore.lua, GetItemScore
 * and GetScore), so the number matches the one players see on tooltips in game.
 *
 * SEASON-CONFIG: only the brackets for item level below 100 are here. The addon
 * switches to other constants for epics at 100 and up, which level 60 gear
 * doesn't reach; add them if a Forever raid tier ever does.
 */
const SCALE = 1.8618;

type Bracket = { a: number; b: number; scale: number };
const EPIC: Bracket = { a: 0.25, b: 1.6275, scale: 1 };
const UNCOMMON: Bracket = { a: 8, b: 2, scale: 1 };
const QUALITY: Record<string, Bracket> = {
  LEGENDARY: { ...EPIC, scale: 1.3 },
  EPIC,
  RARE: { a: 0.75, b: 1.8, scale: 1 },
  UNCOMMON,
  COMMON: { ...UNCOMMON, scale: 0.005 },
  POOR: { ...UNCOMMON, scale: 0.005 },
};

const SLOT_MOD: Record<string, number> = {
  HEAD: 1,
  NECK: 0.5625,
  SHOULDER: 0.75,
  BACK: 0.5625,
  CHEST: 1,
  WRIST: 0.5625,
  HANDS: 0.75,
  WAIST: 0.75,
  LEGS: 1,
  FEET: 0.75,
  FINGER_1: 0.5625,
  FINGER_2: 0.5625,
  TRINKET_1: 0.5625,
  TRINKET_2: 0.5625,
  MAIN_HAND: 1,
  OFF_HAND: 1,
  RANGED: 0.3164,
};
const TWO_HAND_MOD = 2;

/** A hunter's bow is the weapon and their melee weapon a stat stick. */
const HUNTER_RANGED = 5.3224;
const HUNTER_MELEE = 0.3164;

export const isTwoHander = (it: ForeverEquippedItem | undefined) => it?.inventory_type?.type === "TWOHWEAPON";

/** One item's score before any class or dual-wield weighting. */
export function itemGearScore(it: ForeverEquippedItem, itemLevel: number): number {
  const bracket = QUALITY[it.quality.type];
  const slotMod = isTwoHander(it) ? TWO_HAND_MOD : SLOT_MOD[it.slot.type];
  if (!bracket || !slotMod) return 0;
  return Math.max(0, Math.floor(((itemLevel - bracket.a) / bracket.b) * slotMod * SCALE * bracket.scale));
}

/** The character's total over the items whose level is known; null when none
 *  is. With some levels missing it is a floor, not an estimate. */
export function gearScore(
  equipped: ForeverEquippedItem[],
  itemLevels: ReadonlyMap<number, number>,
  className: string | null
): number | null {
  const slots = new Map(equipped.filter((it) => it.slot.type in SLOT_MOD).map((it) => [it.slot.type, it]));
  const hunter = className?.toLowerCase() === "hunter";
  const bothHands = slots.has("MAIN_HAND") && slots.has("OFF_HAND");

  let total = 0;
  let scored = 0;
  for (const [slot, it] of slots) {
    const level = itemLevels.get(it.item.id);
    if (level === undefined) continue;
    scored++;
    let score = itemGearScore(it, level);
    const melee = slot === "MAIN_HAND" || slot === "OFF_HAND";
    if (hunter && slot === "RANGED") score *= HUNTER_RANGED;
    // With no ranged weapon equipped, the melee weapon is the weapon.
    if (hunter && melee && slots.has("RANGED")) score *= HUNTER_MELEE;
    // A two-hander only counts double when it is alone.
    if (melee && bothHands && isTwoHander(it)) score *= 0.5;
    total += score;
  }
  if (scored === 0) return null;
  // The addon rounds down, but never a positive total to 0. Only white and grey
  // gear is a true 0.
  return total > 0 ? Math.max(1, Math.floor(total)) : 0;
}
