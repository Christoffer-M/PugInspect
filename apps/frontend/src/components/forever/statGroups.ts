import type { ForeverStatsData } from "../../queries/forever-character";

export type StatGroup = { name: string; rows: { label: string; value: string }[] };

type Offence = "melee" | "ranged" | "spell";

/** Which offence stats a class is judged on. Hybrids show both: the talent
 *  tree alone doesn't say which one their gear is for. */
const OFFENCE: Record<string, Offence[]> = {
  warrior: ["melee"],
  rogue: ["melee"],
  hunter: ["ranged"],
  mage: ["spell"],
  warlock: ["spell"],
  priest: ["spell"],
  paladin: ["melee", "spell"],
  shaman: ["melee", "spell"],
  druid: ["melee", "spell"],
};

const NO_MANA = new Set(["warrior", "rogue"]);

const whole = (n: number) => n.toLocaleString("en-US");
const percent = (n: number) => `${n.toFixed(2)}%`;
const decimal = (n: number) => n.toFixed(1);

type Entry = [label: string, value: number | null | undefined, format: (n: number) => string];

/** Rows Blizzard sent a value for; no group without any. */
function group(name: string, entries: Entry[]): StatGroup[] {
  const rows = entries.flatMap(([label, value, format]) => (value == null ? [] : [{ label, value: format(value) }]));
  return rows.length > 0 ? [{ name, rows }] : [];
}

/** The stats column, with the offence that fits the class. */
export function statGroups(s: ForeverStatsData, className: string | null | undefined): StatGroup[] {
  const cls = className?.toLowerCase() ?? "";
  // By class where it is known: a druid saved in bear or cat form reports rage
  // or energy, and `mana` is null.
  const usesMana = s.mana != null || (cls in OFFENCE && !NO_MANA.has(cls));
  const heals = cls !== "mage" && cls !== "warlock";
  const offence: Record<Offence, () => StatGroup[]> = {
    melee: () =>
      group("Melee", [
        ["Hit", s.meleeHit, percent],
        ["Crit", s.meleeCrit, percent],
        ["Expertise", s.expertise, decimal],
        ["Attack power", s.attackPower, whole],
        ["Main hand DPS", s.mainHandDps, decimal],
      ]),
    ranged: () =>
      group("Ranged", [
        ["Hit", s.rangedHit, percent],
        ["Crit", s.rangedCrit, percent],
        ["Attack power", s.rangedAttackPower, whole],
      ]),
    spell: () =>
      group("Spell", [
        ["Hit", s.spellHit, percent],
        ["Crit", s.spellCrit, percent],
        ["Spell power", s.spellPower, whole],
        // Only worth a row for a healer whose gear raises it on its own.
        ["Healing power", heals && s.healingPower !== s.spellPower ? s.healingPower : null, whole],
      ]),
  };
  return [
    ...group("Defence", [
      ["Health", s.health, whole],
      ["Armor", s.armor, whole],
      ["Defense", s.defense, whole],
      ["Dodge", s.dodge, percent],
      // 0 means the character can't parry or block at all.
      ["Parry", s.parry || null, percent],
      ["Block", s.block || null, percent],
    ]),
    ...(OFFENCE[cls] ?? (["melee", "spell"] as const)).flatMap((kind) => offence[kind]()),
    ...group("Attributes", [
      ["Strength", s.strength, whole],
      ["Agility", s.agility, whole],
      ["Stamina", s.stamina, whole],
      // Without mana neither does anything worth reading.
      ["Intellect", usesMana ? s.intellect : null, whole],
      ["Spirit", usesMana ? s.spirit : null, whole],
      ["Mana", s.mana, whole],
    ]),
  ];
}

export function resistances(s: ForeverStatsData): StatGroup["rows"] {
  return group("Resistances", [
    ["Fire", s.fireResistance, whole],
    ["Nature", s.natureResistance, whole],
    ["Frost", s.frostResistance, whole],
    ["Shadow", s.shadowResistance, whole],
    ["Arcane", s.arcaneResistance, whole],
  ]).flatMap((g) => g.rows);
}
