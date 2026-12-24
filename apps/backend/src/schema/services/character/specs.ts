import type { SpecRole } from "@repo/graphql-types";

/**
 * SEASON-CONFIG: the canonical class/spec roster and each spec's role.
 *
 * No API we call sends a spec's role alongside the character, so this stays
 * hand-maintained. Names are Blizzard's en_US display names. Revisit at an
 * expansion boundary when specs are added, removed, or change role.
 */
export type SpecDef = {
  className: string;
  specName: string;
  role: SpecRole;
};

const T = "TANK" as const;
const H = "HEALER" as const;
const D = "DPS" as const;

// className, [specName, role][]
const ROSTER: [string, [string, SpecRole][]][] = [
  ["Death Knight", [["Blood", T], ["Frost", D], ["Unholy", D]]],
  ["Demon Hunter", [["Havoc", D], ["Vengeance", T], ["Devourer", D]]],
  ["Druid", [["Balance", D], ["Feral", D], ["Guardian", T], ["Restoration", H]]],
  ["Evoker", [["Devastation", D], ["Preservation", H], ["Augmentation", D]]],
  ["Hunter", [["Beast Mastery", D], ["Marksmanship", D], ["Survival", D]]],
  ["Mage", [["Arcane", D], ["Fire", D], ["Frost", D]]],
  ["Monk", [["Brewmaster", T], ["Mistweaver", H], ["Windwalker", D]]],
  ["Paladin", [["Holy", H], ["Protection", T], ["Retribution", D]]],
  ["Priest", [["Discipline", H], ["Holy", H], ["Shadow", D]]],
  ["Rogue", [["Assassination", D], ["Subtlety", D], ["Outlaw", D]]],
  ["Shaman", [["Elemental", D], ["Enhancement", D], ["Restoration", H]]],
  ["Warlock", [["Affliction", D], ["Demonology", D], ["Destruction", D]]],
  ["Warrior", [["Arms", D], ["Fury", D], ["Protection", T]]],
];

export const SPECS: SpecDef[] = ROSTER.flatMap(([className, specs]) =>
  specs.map(([specName, role]) => ({ className, specName, role }))
);
