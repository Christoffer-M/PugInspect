import { describe, expect, it } from "vitest";
import { resistances, statGroups } from "./statGroups";

const stats = {
  health: 6404, armor: 5910, defense: 374, dodge: 11.554, parry: 12.89, block: 15.16,
  meleeHit: 1.4, meleeCrit: 12.2, expertise: 2.3, attackPower: 747, mainHandDps: 122.12,
  spellHit: 14.3, spellCrit: 16.75, spellPower: 321, healingPower: 321,
  rangedHit: 8.5, rangedCrit: 14.55, rangedAttackPower: 926,
  strength: 281, agility: 144, stamina: 333, intellect: 34, spirit: 65, mana: null,
  fireResistance: 33, natureResistance: 18,
};
const names = (className: string | null, over = {}) => statGroups({ ...stats, ...over }, className).map((g) => g.name);
const labels = (group: string, over = {}, className = "Shaman") =>
  statGroups({ ...stats, ...over }, className).find((g) => g.name === group)?.rows.map((r) => r.label);

describe("statGroups", () => {
  it("shows the offence that fits the class, and both for hybrids", () => {
    expect(names("Warrior")).toEqual(["Defence", "Melee", "Attributes"]);
    expect(names("Hunter")).toEqual(["Defence", "Ranged", "Attributes"]);
    expect(names("Warlock")).toEqual(["Defence", "Spell", "Attributes"]);
    expect(names("Shaman")).toEqual(["Defence", "Melee", "Spell", "Attributes"]);
    expect(names(null)).toEqual(["Defence", "Melee", "Spell", "Attributes"]);
  });

  it("formats values", () => {
    const [defence] = statGroups(stats, "Warrior");
    expect(defence!.rows.map((r) => r.value)).toEqual(["6,404", "5,910", "374", "11.55%", "12.89%", "15.16%"]);
  });

  it("drops rows that say nothing", () => {
    expect(labels("Defence", { parry: 0, block: 0 })).toEqual(["Health", "Armor", "Defense", "Dodge"]);
    expect(labels("Spell")).toEqual(["Hit", "Crit", "Spell power"]);
    expect(labels("Spell", { healingPower: 500 })).toContain("Healing power");
    expect(labels("Spell", { healingPower: 500 }, "Warlock")).not.toContain("Healing power");
    expect(labels("Attributes", {}, "Warrior")).toEqual(["Strength", "Agility", "Stamina"]);
    expect(labels("Attributes", { mana: 4300 })).toEqual(["Strength", "Agility", "Stamina", "Intellect", "Spirit", "Mana"]);
  });

  it("keeps a druid's caster stats when they were saved in a form", () => {
    expect(labels("Attributes", { mana: null }, "Druid")).toEqual(["Strength", "Agility", "Stamina", "Intellect", "Spirit"]);
  });

  it("keeps a real zero, such as no hit at all", () => {
    expect(labels("Melee", { meleeHit: 0 })).toContain("Hit");
  });

  it("has no group when Blizzard sent nothing for it", () => {
    expect(statGroups({}, "Warrior")).toEqual([]);
    expect(resistances({})).toEqual([]);
    expect(resistances(stats)).toEqual([{ label: "Fire", value: "33" }, { label: "Nature", value: "18" }]);
  });
});
