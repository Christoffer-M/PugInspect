import { describe, expect, it } from "vitest";
import { gearScore, itemGearScore } from "./gearScore.js";
import type { ForeverEquippedItem } from "./model.js";

let nextId = 1;
const item = (slot: string, quality: string, type = slot): ForeverEquippedItem => ({
  item: { id: nextId++ },
  slot: { type: slot, name: slot },
  name: slot,
  quality: { type: quality, name: quality },
  media: { key: { href: "" }, id: 0 },
  inventory_type: { type, name: type },
});

/** Items plus the level map gearScore reads. */
const wear = (...rows: [slot: string, quality: string, level: number | null, type?: string][]) => {
  const levels = new Map<number, number>();
  const items = rows.map(([slot, quality, level, type]) => {
    const it = item(slot, quality, type);
    if (level !== null) levels.set(it.item.id, level);
    return it;
  });
  return { items, levels };
};

// garretz-garretz (EU warrior) on 2026-12-22: [slot, quality, level, item score].
const GARRETZ: [string, string, number, number, string?][] = [
  ["HEAD", "RARE", 63, 64],
  ["NECK", "RARE", 61, 35],
  ["SHOULDER", "RARE", 60, 45],
  ["BACK", "RARE", 62, 35, "CLOAK"],
  ["CHEST", "RARE", 63, 64],
  ["WRIST", "RARE", 65, 37],
  ["HANDS", "EPIC", 55, 46, "HAND"],
  ["WAIST", "EPIC", 60, 51],
  ["LEGS", "EPIC", 65, 74],
  ["FEET", "EPIC", 65, 55],
  ["FINGER_1", "RARE", 59, 33, "FINGER"],
  ["FINGER_2", "RARE", 68, 39, "FINGER"],
  ["TRINKET_1", "RARE", 60, 34, "TRINKET"],
  ["TRINKET_2", "EPIC", 65, 41, "TRINKET"],
  ["MAIN_HAND", "EPIC", 70, 79, "WEAPON"],
  ["OFF_HAND", "RARE", 60, 61, "SHIELD"],
  ["RANGED", "EPIC", 70, 25, "THROWN"],
];

describe("itemGearScore", () => {
  it.each(GARRETZ)("%s %s at %i scores %i", (slot, quality, level, expected, type) => {
    expect(itemGearScore(item(slot, quality, type), level)).toBe(expected);
  });

  it("weights a two-hander double and a legendary by 1.3", () => {
    expect(itemGearScore(item("MAIN_HAND", "EPIC", "TWOHWEAPON"), 70)).toBe(159);
    expect(itemGearScore(item("MAIN_HAND", "LEGENDARY", "WEAPON"), 70)).toBe(103);
  });

  it("scores common gear, low uncommons and unscored slots 0, never below", () => {
    expect(itemGearScore(item("HEAD", "COMMON"), 60)).toBe(0);
    expect(itemGearScore(item("HEAD", "UNCOMMON"), 5)).toBe(0);
    expect(itemGearScore(item("SHIRT", "EPIC"), 60)).toBe(0);
  });
});

describe("gearScore", () => {
  it("totals 818 for the live character", () => {
    const { items, levels } = wear(...GARRETZ.map(([s, q, l, , t]) => [s, q, l, t] as [string, string, number, string?]));
    expect(gearScore(items, levels, "Warrior")).toBe(818);
  });

  it("leaves out items with no known level, and is null when none has one", () => {
    const { items, levels } = wear(["HEAD", "RARE", 63], ["NECK", "RARE", null]);
    expect(gearScore(items, levels, "Warrior")).toBe(64);
    expect(gearScore(items, new Map(), "Warrior")).toBeNull();
  });

  it("is 0 for all-white gear, and 1 for a positive total below 1", () => {
    const white = wear(["CHEST", "COMMON", 10], ["LEGS", "COMMON", 10]);
    expect(gearScore(white.items, white.levels, "Warrior")).toBe(0);
    // Main hand scores 2, × 0.3164 for a hunter = 0.63; the white bow adds 0.
    const hunter = wear(["MAIN_HAND", "UNCOMMON", 11, "WEAPON"], ["RANGED", "COMMON", 10]);
    expect(gearScore(hunter.items, hunter.levels, "Hunter")).toBe(1);
  });

  it("halves a two-hander only when the other hand is filled", () => {
    const alone = wear(["MAIN_HAND", "EPIC", 70, "TWOHWEAPON"]);
    expect(gearScore(alone.items, alone.levels, "Warrior")).toBe(159);
    const both = wear(["MAIN_HAND", "EPIC", 70, "TWOHWEAPON"], ["OFF_HAND", "EPIC", 70, "TWOHWEAPON"]);
    expect(gearScore(both.items, both.levels, "Warrior")).toBe(159);
  });

  it("weights a hunter's bow up and their melee weapon down", () => {
    const { items, levels } = wear(["MAIN_HAND", "EPIC", 70, "TWOHWEAPON"], ["RANGED", "EPIC", 70]);
    // 159 × 0.3164 + 25 × 5.3224
    expect(gearScore(items, levels, "Hunter")).toBe(183);
    expect(gearScore(items, levels, "Warrior")).toBe(184);
  });

  it("leaves a hunter's melee weapon alone when no ranged weapon is equipped", () => {
    const { items, levels } = wear(["MAIN_HAND", "EPIC", 70, "TWOHWEAPON"]);
    expect(gearScore(items, levels, "Hunter")).toBe(159);
  });
});
