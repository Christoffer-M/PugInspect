import { describe, expect, it } from "vitest";
import { weakestSlots, weaponSlots, wornSets } from "./gearLayout";

const at = (slot: string, itemLevel: number | null) => ({ slot, itemLevel });

describe("weakestSlots", () => {
  it("groups the lowest levels, lowest first, and skips unknown ones", () => {
    const items = [at("HEAD", 63), at("HANDS", 55), at("WAIST", 60), at("FINGER_1", 59), at("OFF_HAND", 60), at("FEET", null)];
    expect(weakestSlots(items)).toEqual([
      { itemLevel: 55, slots: ["Hands"] },
      { itemLevel: 59, slots: ["Ring 1"] },
      { itemLevel: 60, slots: ["Waist", "Off hand"] },
    ]);
  });

  it("never lists the highest level as an upgrade", () => {
    expect(weakestSlots([at("HEAD", 60), at("LEGS", 65)])).toEqual([{ itemLevel: 60, slots: ["Head"] }]);
    expect(weakestSlots([at("HEAD", 60), at("LEGS", 60)])).toEqual([]);
    expect(weakestSlots([])).toEqual([]);
  });
});

describe("weaponSlots", () => {
  it("drops the off hand only next to a two-hander", () => {
    expect(weaponSlots({ items: [{ slot: "MAIN_HAND" }], twoHanded: true })).toEqual(["MAIN_HAND", "RANGED"]);
    expect(weaponSlots({ items: [{ slot: "MAIN_HAND" }], twoHanded: false })).toEqual(["MAIN_HAND", "OFF_HAND", "RANGED"]);
    expect(weaponSlots({ items: [{ slot: "OFF_HAND" }], twoHanded: true })).toContain("OFF_HAND");
  });
});

describe("wornSets", () => {
  it("names each set once, and leaves out single pieces", () => {
    const piece = (set: string | null) => ({ tooltip: { set } });
    expect(wornSets([piece("Valor (2/8)"), piece(null), piece("Valor (2/8)"), piece("Glory (1/6)")])).toEqual(["Valor (2/8)"]);
  });
});
