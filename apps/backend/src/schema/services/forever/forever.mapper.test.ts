import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  DEFAULT_FOREVER_RULES,
  deriveReadiness,
  foreverArmoryUrl,
  mapAvatarUrl,
  mapRenderUrl,
  mapForeverBuild,
  mapForeverCharacter,
  mapForeverGear,
  mapForeverProfessions,
  mapForeverRaids,
  mapForeverStats,
  type ForeverRules,
} from "./forever.mapper.js";
import type {
  ForeverAchievementStatistics,
  ForeverAchievements,
  ForeverBundle,
  ForeverEquipment,
  ForeverEquippedItem,
} from "./model.js";

const fixture = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8")) as T;

const bundle = (): ForeverBundle => ({
  profile: fixture("character-profile.json"),
  equipment: fixture("equipment.json"),
  media: fixture("character-media.json"),
  statistics: fixture("statistics.json"),
  achievement_statistics: fixture("achievements-statistics.json"),
  achievements: fixture("achievements.json"),
  specializations: fixture("specializations.json"),
  professions: fixture("professions.json"),
  quests: fixture("quests-completed.json"),
  fetchedAt: 1_797_000_000,
});

const RULES: ForeverRules = {
  maxLevel: 60,
  professionCap: 300,
  enchantableSlots: ["HEAD", "NECK", "SHOULDER", "BACK", "CHEST", "WRIST", "HANDS", "LEGS", "FEET", "MAIN_HAND", "OFF_HAND", "RANGED"],
  raids: [
    {
      slug: "the-barrow-deeps",
      name: "The Barrow Deeps",
      achievementIds: [62035, 64020],
      bosses: [
        { name: "Chillhowl", criteriaIds: [230806, 234187] },
        { name: "Khalith the Dreadspinner", criteriaIds: [230802, 234183] },
        { name: "Elder Tangleclaw", criteriaIds: [230801, 234182] },
        { name: "Well of Sorrow", criteriaIds: [230804, 234185] },
        { name: "Amethrax", criteriaIds: [230803, 234184] },
        { name: "Del'lynar Songwood", criteriaIds: [230805, 234186] },
        { name: "Ravus and Darlissa", criteriaIds: [230807, 234188] },
        { name: "Sonya Darkhallow", criteriaIds: [230800, 234181] },
      ],
      attunementQuestIds: [],
    },
    {
      slug: "onyxias-lair",
      name: "Onyxia's Lair",
      achievementIds: [684, 64030],
      bosses: [{ name: "Onyxia", statisticId: 1098 }],
      attunementQuestIds: [],
    },
  ],
  targetRaid: "onyxias-lair",
  caps: [],
};

describe("mapForeverCharacter (live sample)", () => {
  const character = mapForeverCharacter(bundle(), { region: "eu", slug: "garretz-garretz" }, RULES);

  it("maps identity without a realm, item level or active_spec", () => {
    expect(character).toMatchObject({
      slug: "garretz-garretz",
      name: "Garretz",
      surname: "Garretz",
      region: "eu",
      level: 60,
      class: "Warrior",
      race: "High Order Skyborne",
      guild: "Dragonslayers",
      ruleset: "Normal",
      fetchedAt: 1_797_000_000,
    });
    expect(character.avatarUrl).toBe(
      "https://render.worldofwarcraft.com/forever-eu/character/6945/189/6314173-avatar.jpg"
    );
    expect(character.renderUrl).toBe(
      "https://render.worldofwarcraft.com/forever-eu/character/6945/189/6314173-main-raw.png"
    );
  });

  it("links the region's armory page", () => {
    expect(character.armoryUrl).toBe(
      "https://worldofwarcraft.blizzard.com/en-gb/forever/eu/armory/character/garretz-garretz"
    );
  });

  it("measures readiness against the target raid", () => {
    expect(character.readiness.targetRaid).toBe("Onyxia's Lair");
    expect(character.readiness.levelCap).toBe(60);
  });

  it("ships with the generated config", () => {
    expect(DEFAULT_FOREVER_RULES.raids.some((r) => r.slug === DEFAULT_FOREVER_RULES.targetRaid)).toBe(true);
    expect(DEFAULT_FOREVER_RULES.enchantableSlots).toContain("BACK");
  });

  it("leaves a section null when its endpoint is missing, and still judges the rest", () => {
    const { equipment: _e, specializations: _s, ...rest } = bundle();
    const partial = mapForeverCharacter(rest as ForeverBundle, { region: "eu", slug: "garretz-garretz" }, RULES);
    expect(partial.gear).toBeNull();
    expect(partial.build).toBeNull();
    expect(partial.readiness.checks).toEqual([]);
    expect(partial.professions).not.toBeNull();
  });
});

describe("mapForeverBuild", () => {
  it("takes the spec from the active group's highest-points tree", () => {
    // Active group is 4 / 15 / 32; the inactive one is 33 / 17 / 1 (Arms).
    expect(mapForeverBuild(fixture("specializations.json"))).toEqual({
      spec: "Protection",
      trees: [
        { name: "Arms", points: 4 },
        { name: "Fury", points: 15 },
        { name: "Protection", points: 32 },
      ],
    });
  });

  it("has no spec when no points are spent", () => {
    const build = mapForeverBuild({
      specialization_groups: [
        { is_active: true, specializations: [{ specialization: { id: 1, name: "Arms" }, spent_points: 0 }] },
      ],
    });
    expect(build?.spec).toBeNull();
  });

  it("is null without specialization groups", () => {
    expect(mapForeverBuild({})).toBeNull();
  });
});

describe("mapForeverGear", () => {
  const gear = mapForeverGear(fixture("equipment.json"), RULES.enchantableSlots);

  it("lists gear slots in paper-doll order, without the shirt", () => {
    expect(gear.items.map((i) => i.slot)).toEqual(["HEAD", "SHOULDER", "LEGS", "FEET", "MAIN_HAND"]);
    expect(gear.filledSlots).toBe(5);
  });

  it("strips the 'Enchanted: ' prefix and counts enchanted slots", () => {
    const feet = gear.items.find((i) => i.slot === "FEET");
    expect(feet).toMatchObject({ enchant: "Agility +7", enchantable: true, quality: "RARE" });
    expect(gear.items.find((i) => i.slot === "HEAD")?.enchant).toBeNull();
    expect(gear.enchantableSlots).toBe(5);
    expect(gear.enchantedSlots).toBe(2);
  });

  it("keeps the shirt apart from the gear", () => {
    expect(gear.cosmetics.map((i) => [i.slot, i.name, i.enchantable])).toEqual([["SHIRT", "Fine Cloth Shirt", false]]);
  });

  it("carries the in-game tooltip's lines", () => {
    const at = (slot: string) => gear.items.find((i) => i.slot === slot)!.tooltip;
    expect(at("HEAD")).toEqual({
      binding: "Binds when picked up",
      inventoryType: "Head",
      subclass: "Plate",
      weapon: [],
      armor: "526 Armor",
      stats: ["+9 Agility", "+15 Strength", "+27 Stamina"],
      effects: ["+8 Health Per 5 Sec."],
      durability: "Durability 80 / 80",
      requiredLevel: "Requires Level 57",
      transmog: "Hidden Helm",
      set: "Battlegear of Valor (3/8)",
      setBonuses: ["Set: +8 All Resistances.", "Set: +15 Strength."],
    });
    expect(at("MAIN_HAND")).toMatchObject({
      inventoryType: "One-Hand",
      weapon: ["63 - 119 Damage", "Speed 2.20", "(41.4 damage per second)"],
      armor: null,
      set: null,
      setBonuses: [],
    });
    expect(at("LEGS").effects.at(-1)).toMatch(/^Equip: Increases your chance to Block/);
  });

  it("skips a set bonus without a text", () => {
    const effects = [{ required_count: 2, is_active: true }, { display_string: "Set: +8.", required_count: 2, is_active: true }];
    const set = { item_set: { id: 1, name: "Valor" }, effects } as ForeverEquippedItem["set"];
    expect(only(item("LEGS", 4, 4, { set })).tooltip.setBonuses).toEqual(["Set: +8."]);
  });

  it("has no transmog line for an item showing its own look", () => {
    const transmog = (name: string) => only(item("LEGS", 4, 4, { transmog: { item: { id: 1, name } } })).tooltip.transmog;
    expect(transmog("LEGS")).toBeNull();
    expect(transmog("Warmaster Legguards")).toBe("Warmaster Legguards");
  });

  it("averages and scores the items whose level is known, and says how many", () => {
    // Head 63 (rare) and legs 65 (epic) known; shoulders, feet and sword not.
    const levels = new Map([[16731, 63], [278920, 65]]);
    const partial = mapForeverGear(fixture("equipment.json"), RULES.enchantableSlots, levels, "Warrior");
    expect(partial).toMatchObject({ itemLevel: (63 + 65) / 13, gearScore: 64 + 74, itemLevelCount: 2, filledSlots: 5 });
    expect(partial.items.map((i) => i.gearScore)).toEqual([64, null, 74, null, null]);
    // 13 = the two known items and the 11 empty slots.
    expect(partial.items.map((i) => i.itemLevel)).toEqual([63, null, 65, null, null]);
  });

  it("has no average or GearScore with no level known", () => {
    expect(gear).toMatchObject({ itemLevel: null, gearScore: null, itemLevelCount: 0 });
  });

  // ceases-cease (EU rogue), read off the game's character panel on 2026-12-24.
  const wearing = (levels: Record<string, number>, mainHand = "WEAPON") => {
    const slots = Object.keys(levels);
    const items = slots.map((slot, i) => ({
      ...item(slot, 4, 0),
      item: { id: i + 1 },
      inventory_type: { type: slot === "MAIN_HAND" ? mainHand : slot, name: "" },
    }));
    const byId = new Map(slots.map((slot, i) => [i + 1, levels[slot]!]));
    return mapForeverGear({ equipped_items: items }, RULES.enchantableSlots, byId, "Rogue").itemLevel;
  };
  const ROGUE = {
    HEAD: 62, NECK: 63, SHOULDER: 60, BACK: 63, CHEST: 61, WRIST: 65, HANDS: 55, WAIST: 60, LEGS: 70, FEET: 59,
    FINGER_1: 54, FINGER_2: 63, TRINKET_1: 61, TRINKET_2: 55, MAIN_HAND: 63, OFF_HAND: 62, RANGED: 48,
  };

  it("averages like the game's character panel: no ranged weapon, empty slots as 0", () => {
    expect(wearing(ROGUE)).toBe(61);
    const { NECK: _n, BACK: _b, WRIST: _w, LEGS: _l, ...stripped } = ROGUE;
    expect(wearing({ ...stripped, TRINKET_1: 51 })).toBeCloseTo(44.06, 2);
  });

  it("counts a two-hander for both hands, but only while the off hand is empty", () => {
    const { OFF_HAND: _o, ...twoHander } = ROGUE;
    expect(wearing(twoHander, "TWOHWEAPON")).toBe((61 * 16 - 62 + 63) / 16);
    expect(wearing(twoHander)).toBe((61 * 16 - 62) / 16);
    expect(wearing(ROGUE, "TWOHWEAPON")).toBe(61);
  });

  const item = (slot: string, cls: number, sub: number, extra: Partial<ForeverEquippedItem> = {}): ForeverEquippedItem => ({
    item: { id: 1 },
    slot: { type: slot, name: slot },
    name: slot,
    quality: { type: "RARE", name: "Rare" },
    media: { key: { href: "https://eu.api.blizzard.com/data/wow/media/item/1" }, id: 1 },
    item_class: { id: cls, name: "" },
    item_subclass: { id: sub, name: "" },
    ...extra,
  });
  const only = (it: ForeverEquippedItem) =>
    mapForeverGear({ equipped_items: [it] } satisfies ForeverEquipment, RULES.enchantableSlots).items[0]!;

  it("expects a scope only on a bow, gun or crossbow", () => {
    expect(only(item("RANGED", 2, 2)).enchantable).toBe(true); // bow
    expect(only(item("RANGED", 2, 19)).enchantable).toBe(false); // wand
    expect(only(item("RANGED", 2, 16)).enchantable).toBe(false); // thrown
    expect(only(item("RANGED", 4, 7)).enchantable).toBe(false); // libram
  });

  it("expects an off-hand enchant only on a shield or a weapon", () => {
    expect(only(item("OFF_HAND", 4, 6)).enchantable).toBe(true); // shield
    expect(only(item("OFF_HAND", 2, 7)).enchantable).toBe(true); // sword
    expect(only(item("OFF_HAND", 4, 0)).enchantable).toBe(false); // held in off hand
  });

  it("ignores temporary enchants (oils, poisons)", () => {
    const oiled = item("MAIN_HAND", 2, 7, {
      enchantments: [{ display_string: "Brilliant Wizard Oil", enchantment_slot: { id: 1, type: "TEMPORARY" } }],
    });
    expect(only(oiled).enchant).toBeNull();
  });

  it("ignores a Windfury Totem buff, which has no enchantment slot type", () => {
    const windfury = { display_string: "Windfury 4", enchantment_id: 1669, enchantment_slot: { id: 8 } };
    expect(only(item("MAIN_HAND", 2, 4, { enchantments: [windfury] })).enchant).toBeNull();
    const enchanted = item("MAIN_HAND", 2, 1, {
      enchantments: [
        { display_string: "Enchanted: +65 Spell Power", enchantment_id: 7662, enchantment_slot: { id: 0, type: "PERMANENT" } },
        windfury,
      ],
    });
    expect(only(enchanted).enchant).toBe("+65 Spell Power");
  });

  it("expects a neck enchant", () => {
    const neck = item("NECK", 15, 0, {
      enchantments: [{ display_string: "Enchanted: Strength +5", enchantment_id: 856, enchantment_slot: { id: 0, type: "PERMANENT" } }],
    });
    expect(only(neck)).toMatchObject({ enchantable: true, enchant: "Strength +5" });
    expect(DEFAULT_FOREVER_RULES.enchantableSlots).toContain("NECK");
  });

  it("says when a two-hander leaves the off hand empty", () => {
    const twoHander = item("MAIN_HAND", 2, 8, { inventory_type: { type: "TWOHWEAPON", name: "Two-Hand" } });
    expect(mapForeverGear({ equipped_items: [twoHander] }, RULES.enchantableSlots).twoHanded).toBe(true);
    expect(mapForeverGear({ equipped_items: [] }, RULES.enchantableSlots).twoHanded).toBe(false);
  });
});

describe("mapForeverProfessions", () => {
  it("calls 300 capped, not the trained rank's max", () => {
    expect(mapForeverProfessions(fixture("professions.json"), 300).filter((p) => !p.secondary)).toEqual([
      { name: "Mining", skill: 300, rankCap: 300, capped: true, secondary: false },
      { name: "Blacksmithing", skill: 204, rankCap: 225, capped: false, secondary: false },
    ]);
  });

  it("marks cooking, fishing and first aid as secondary", () => {
    const secondary = mapForeverProfessions(fixture("professions.json"), 300).filter((p) => p.secondary);
    expect(secondary.length).toBeGreaterThan(0);
  });
});

describe("mapForeverRaids", () => {
  const sources = () => ({
    statistics: fixture<ForeverAchievementStatistics>("achievements-statistics.json"),
    achievements: fixture<ForeverAchievements>("achievements.json"),
  });

  it("reads Forever raid kills from the account-wide achievement criteria", () => {
    const [deeps] = mapForeverRaids(sources(), RULES.raids)!;
    expect(deeps).toMatchObject({ slug: "the-barrow-deeps", killedBosses: 7, accountWide: true });
    expect(deeps!.bosses).toEqual([
      { name: "Chillhowl", kills: 2 },
      { name: "Khalith the Dreadspinner", kills: 2 },
      { name: "Elder Tangleclaw", kills: 2 },
      { name: "Well of Sorrow", kills: 2 },
      { name: "Amethrax", kills: 2 },
      { name: "Del'lynar Songwood", kills: 1 },
      { name: "Ravus and Darlissa", kills: 1 },
      { name: "Sonya Darkhallow", kills: 0 },
    ]);
  });

  it("reads Onyxia from the character's own statistic", () => {
    const onyxia = mapForeverRaids(sources(), RULES.raids)!.find((r) => r.slug === "onyxias-lair");
    expect(onyxia).toEqual({
      slug: "onyxias-lair",
      name: "Onyxia's Lair",
      bosses: [{ name: "Onyxia", kills: 1 }],
      killedBosses: 1,
      accountWide: false,
    });
  });

  it("counts a boss killed in either copy of the achievement", () => {
    const achievements: ForeverAchievements = {
      achievements: [
        {
          id: 64020,
          achievement: { name: "Conqueror of the Deeps", id: 0 },
          criteria: { id: 234180, is_completed: false, child_criteria: [{ id: 234187, is_completed: true, amount: 3 }] },
        },
        // Not one of the raid's achievements: its criteria are ignored.
        {
          id: 1,
          achievement: { name: "Something else", id: 1 },
          criteria: { id: 9, is_completed: false, child_criteria: [{ id: 230801, is_completed: true, amount: 5 }] },
        },
      ],
    };
    const [deeps] = mapForeverRaids({ ...sources(), achievements }, RULES.raids)!;
    expect(deeps!.bosses.find((b) => b.name === "Chillhowl")?.kills).toBe(3);
    expect(deeps!.bosses.find((b) => b.name === "Elder Tangleclaw")?.kills).toBe(0);
    expect(deeps!.killedBosses).toBe(1);
  });

  it("counts a completed criterion without an amount as one kill", () => {
    const achievements: ForeverAchievements = {
      achievements: [
        {
          id: 62035,
          achievement: { name: "Conqueror of the Deeps", id: 0 },
          criteria: { id: 230799, is_completed: false, child_criteria: [{ id: 230800, is_completed: true }] },
        },
      ],
    };
    const [deeps] = mapForeverRaids({ ...sources(), achievements }, RULES.raids)!;
    expect(deeps!.bosses.find((b) => b.name === "Sonya Darkhallow")).toEqual({ name: "Sonya Darkhallow", kills: 1 });
  });

  it("reads an unlisted boss as zero kills", () => {
    const raids = mapForeverRaids({ statistics: { categories: [] }, achievements: {} }, RULES.raids)!;
    expect(raids.map((r) => r.killedBosses)).toEqual([0, 0]);
  });

  it("leaves out a raid whose endpoint is missing, and is null when none is left", () => {
    expect(mapForeverRaids({ statistics: sources().statistics }, RULES.raids)!.map((r) => r.slug)).toEqual(["onyxias-lair"]);
    expect(mapForeverRaids({ achievements: sources().achievements }, RULES.raids)!.map((r) => r.slug)).toEqual([
      "the-barrow-deeps",
    ]);
    expect(mapForeverRaids({}, RULES.raids)).toBeNull();
  });

  it("ships the Barrow Deeps in Dungeon Journal order", () => {
    const deeps = DEFAULT_FOREVER_RULES.raids.find((r) => r.slug === "the-barrow-deeps");
    expect(deeps?.bosses.map((b) => b.name)).toEqual([
      "Chillhowl",
      "Khalith the Dreadspinner",
      "Elder Tangleclaw",
      "Well of Sorrow",
      "Amethrax",
      "Del'lynar Songwood",
      "Ravus and Darlissa",
      "Sonya Darkhallow",
    ]);
  });

  it("ships Hyjal Summit in Dungeon Journal order", () => {
    const hyjal = DEFAULT_FOREVER_RULES.raids.find((r) => r.slug === "hyjal-summit");
    expect(hyjal?.bosses.map((b) => b.name)).toEqual([
      "Bandalar",
      "Ancient of Decay",
      "Time-Lost Battalion",
      "Sylvestris Dusksong",
      "Old Gloomlurker",
      "Gharalis the Abyssal",
      "Kathris the Haunted",
      "Elder Minderel",
      "Anara Chillwind",
      "Tracker Stillwind",
      "Council of Thorns",
      "The Wild King",
      "Nythus the Dreambound",
    ]);
  });

  it("ships both Tier 1 raids with criteria for every boss", () => {
    const deeps = DEFAULT_FOREVER_RULES.raids.find((r) => r.slug === "the-barrow-deeps");
    const hyjal = DEFAULT_FOREVER_RULES.raids.find((r) => r.slug === "hyjal-summit");
    expect(deeps?.bosses).toHaveLength(8);
    expect(hyjal?.bosses).toHaveLength(13);
    for (const boss of [...deeps!.bosses, ...hyjal!.bosses]) expect(boss.criteriaIds).toHaveLength(2);
  });
});

describe("mapForeverStats", () => {
  it("reads percentages and effective values", () => {
    expect(mapForeverStats(fixture("statistics.json"))).toMatchObject({
      meleeHit: 0.8,
      rangedHit: 0.8,
      spellHit: 0.8,
      defense: 364,
      health: 5054,
      armor: 1533, // base underflows here
      dodge: 7.750395,
      attackPower: 611,
      expertise: 2.3,
      strength: 204,
      shadowResistance: 4,
    });
  });

  it("calls power mana only when it is", () => {
    expect(mapForeverStats(fixture("statistics.json")).mana).toBeNull(); // rage
    expect(mapForeverStats({ power: 4300, power_type: { id: 0, name: "Mana" } }).mana).toBe(4300);
  });

  it("drops a number GraphQL's Int can't hold instead of failing the page", () => {
    const underflow = { base: 0, effective: 4294967182 };
    expect(mapForeverStats({ armor: underflow, health: 12.6 })).toMatchObject({ armor: null, health: 13 });
  });

  it("is null for a stat Blizzard leaves out", () => {
    expect(new Set(Object.values(mapForeverStats({})))).toEqual(new Set([null]));
  });
});

describe("mapAvatarUrl", () => {
  it("is null when character-media has not rendered yet", () => {
    expect(mapAvatarUrl(undefined)).toBeNull();
    expect(mapAvatarUrl({ assets: [] })).toBeNull();
    expect(mapRenderUrl(undefined)).toBeNull();
  });
});

describe("foreverArmoryUrl", () => {
  it("uses each region's locale", () => {
    expect(foreverArmoryUrl("us", "a-b")).toBe("https://worldofwarcraft.blizzard.com/en-us/forever/us/armory/character/a-b");
  });
});

describe("deriveReadiness", () => {
  const gear = mapForeverGear(fixture("equipment.json"), RULES.enchantableSlots);
  const stats = mapForeverStats(fixture("statistics.json"));

  it("reports bare enchantable slots as gaps", () => {
    const r = deriveReadiness({ className: "Warrior", spec: "Protection", gear, stats, quests: null }, RULES);
    expect(r.checks).toEqual([
      {
        kind: "ENCHANTS",
        label: "Enchants",
        passed: false,
        value: "2",
        target: "/ 5 slots",
        gaps: 3,
        missing: ["HEAD", "LEGS", "MAIN_HAND"],
      },
    ]);
    expect(r.gaps).toBe(3);
  });

  it("shows no cap or attunement tile while their config is empty", () => {
    const r = deriveReadiness({ className: "Warrior", spec: "Protection", gear, stats, quests: fixture("quests-completed.json") }, RULES);
    expect(r.checks.map((c) => c.kind)).toEqual(["ENCHANTS"]);
  });

  it("checks a configured cap for the class and spec only", () => {
    const rules: ForeverRules = {
      ...RULES,
      caps: [
        { class: "Warrior", spec: "Protection", stat: "defense", target: 440 },
        { class: "Warrior", stat: "melee_hit", target: 6 },
        { class: "Rogue", stat: "melee_hit", target: 9 },
      ],
    };
    const r = deriveReadiness({ className: "Warrior", spec: "Protection", gear: null, stats, quests: null }, rules);
    expect(r.checks).toEqual([
      { kind: "CAP", label: "Defense", passed: false, value: "364", target: "/ 440", gaps: 1, missing: ["defense"] },
      { kind: "CAP", label: "Melee hit", passed: false, value: "0.8%", target: "/ 6% cap", gaps: 1, missing: ["melee_hit"] },
    ]);
    const fury = deriveReadiness({ className: "Warrior", spec: "Fury", gear: null, stats, quests: null }, rules);
    expect(fury.checks.map((c) => c.label)).toEqual(["Melee hit"]);
  });

  it("checks attunement against completed quests when quest ids are configured", () => {
    const rules: ForeverRules = {
      ...RULES,
      raids: RULES.raids.map((r) => (r.slug === "onyxias-lair" ? { ...r, attunementQuestIds: [6502, 6602] } : r)),
    };
    // The sample has 6502 Drakefire Amulet.
    const done = deriveReadiness({ className: "Warrior", spec: null, gear: null, stats: null, quests: fixture("quests-completed.json") }, rules);
    expect(done.checks).toEqual([
      { kind: "ATTUNEMENT", label: "Attunement", passed: true, value: "Done", target: "Onyxia's Lair", gaps: 0, missing: [] },
    ]);
    const notDone = deriveReadiness({ className: "Warrior", spec: null, gear: null, stats: null, quests: { quests: [] } }, rules);
    expect(notDone.gaps).toBe(1);
  });
});
