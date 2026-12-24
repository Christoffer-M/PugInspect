import type {
  ForeverBuild,
  ForeverCharacter,
  ForeverCheck,
  ForeverGear,
  ForeverGearItem,
  ForeverItemTooltip,
  ForeverProfession,
  ForeverRaid,
  ForeverReadiness,
  ForeverStats,
} from "@repo/graphql-types";
// SEASON-CONFIG: the readiness rules come from scripts/season-config.mts (FOREVER_*).
import {
  FOREVER_CAPS,
  FOREVER_ENCHANTABLE_SLOTS,
  FOREVER_MAX_LEVEL,
  FOREVER_PROFESSION_CAP,
  FOREVER_RAIDS,
  FOREVER_TARGET_RAID,
  type ForeverCapConfig,
  type ForeverRaidConfig,
} from "../../../generated/foreverConfig.js";
import type {
  ForeverAchievementCriterion,
  ForeverAchievements,
  ForeverAchievementStatistics,
  ForeverBundle,
  ForeverCompletedQuests,
  ForeverEquipment,
  ForeverEquippedItem,
  ForeverMedia,
  ForeverProfessions,
  ForeverSpecializations,
  ForeverStatisticCategory,
  ForeverStatistics,
} from "./model.js";
import { gearScore, isTwoHander, itemGearScore } from "./gearScore.js";

/** The hand-maintained rules, injectable so tests can exercise checks the
 *  shipped config leaves off (caps, attunement). */
export type ForeverRules = {
  maxLevel: number;
  professionCap: number;
  enchantableSlots: string[];
  raids: ForeverRaidConfig[];
  targetRaid: string;
  caps: ForeverCapConfig[];
};

export const DEFAULT_FOREVER_RULES: ForeverRules = {
  maxLevel: FOREVER_MAX_LEVEL,
  professionCap: FOREVER_PROFESSION_CAP,
  enchantableSlots: FOREVER_ENCHANTABLE_SLOTS,
  raids: FOREVER_RAIDS,
  targetRaid: FOREVER_TARGET_RAID,
  caps: FOREVER_CAPS,
};

/** Classic paper-doll order. Shirt, tabard and ammo are left out: nobody vets those. */
export const GEAR_SLOTS = [
  "HEAD", "NECK", "SHOULDER", "BACK", "CHEST", "WRIST", "HANDS", "WAIST", "LEGS", "FEET",
  "FINGER_1", "FINGER_2", "TRINKET_1", "TRINKET_2", "MAIN_HAND", "OFF_HAND", "RANGED",
];

/** Shown with the gear, never judged or counted. */
const COSMETIC_SLOTS = ["SHIRT", "TABARD"];

// Classic item class / subclass ids, stable since 2004.
const ITEM_CLASS_WEAPON = 2;
const ITEM_CLASS_ARMOR = 4;
const ARMOR_SUBCLASS_SHIELD = 6;
/** Bow, gun, crossbow: the ranged weapons a scope goes on. Not wands or thrown. */
const SCOPEABLE_SUBCLASSES = new Set([2, 3, 18]);

const ARMORY_LOCALES: Record<string, string> = { eu: "en-gb", us: "en-us", kr: "ko-kr", tw: "zh-tw" };

export function foreverArmoryUrl(region: string, slug: string): string {
  const locale = ARMORY_LOCALES[region] ?? "en-us";
  return `https://worldofwarcraft.blizzard.com/${locale}/forever/${region}/armory/character/${encodeURIComponent(slug)}`;
}

export function mapAvatarUrl(media: ForeverMedia | undefined): string | null {
  return media?.assets?.find((a) => a.key === "avatar")?.value ?? null;
}

export function mapRenderUrl(media: ForeverMedia | undefined): string | null {
  return media?.assets?.find((a) => a.key === "main-raw")?.value ?? null;
}

/** The active group's trees, and the spec as the tree with the most points —
 *  Forever profiles carry no active_spec. */
export function mapForeverBuild(specs: ForeverSpecializations): ForeverBuild | null {
  const groups = specs.specialization_groups ?? [];
  const active = groups.find((g) => g.is_active) ?? (groups.length === 1 ? groups[0] : undefined);
  if (!active) return null;

  const trees = active.specializations.map((t) => ({
    name: t.specialization_name ?? t.specialization.name,
    points: t.spent_points ?? 0,
  }));
  const top = trees.reduce<{ name: string; points: number } | null>(
    (best, t) => (t.points > (best?.points ?? 0) ? t : best),
    null
  );
  return {
    spec: top?.name ?? null,
    trees,
  };
}

function isEnchantable(it: ForeverEquippedItem, enchantableSlots: string[]): boolean {
  const slot = it.slot.type;
  if (!enchantableSlots.includes(slot)) return false;
  const cls = it.item_class?.id;
  const sub = it.item_subclass?.id;
  // A held-in-off-hand item (orb, tome) takes no enchant; a shield or an
  // off-hand weapon does.
  if (slot === "OFF_HAND") {
    return cls === ITEM_CLASS_WEAPON || (cls === ITEM_CLASS_ARMOR && sub === ARMOR_SUBCLASS_SHIELD);
  }
  // Scopes only fit bows, guns and crossbows; a wand, thrown weapon or relic
  // in the ranged slot has nothing to enchant.
  if (slot === "RANGED") return cls === ITEM_CLASS_WEAPON && sub !== undefined && SCOPEABLE_SUBCLASSES.has(sub);
  return true;
}

// Only the PERMANENT slot is an enchant. Oils and poisons are TEMPORARY, and a
// Windfury Totem buff comes through as slot 8 with no type: neither counts.
function permanentEnchant(it: ForeverEquippedItem) {
  return it.enchantments?.find((e) => e.enchantment_slot?.type === "PERMANENT");
}

/** Item level as the game's character panel works it out: 16 slots, without
 *  the ranged one, where an empty slot counts as 0. Checked in game on
 *  2026-12-24: 61.00 fully geared and 44.06 with four items off. A two-hander
 *  fills both hands, as on retail; not confirmed in game for Forever.
 *  Items with no known level are left out; null when none is known. */
export function averageItemLevel(
  bySlot: ReadonlyMap<string, ForeverEquippedItem>,
  itemLevels: ReadonlyMap<number, number>
): number | null {
  const fillsBothHands = isTwoHander(bySlot.get("MAIN_HAND")) && !bySlot.has("OFF_HAND");
  let total = 0;
  let slots = 0;
  let known = 0;
  for (const slot of GEAR_SLOTS) {
    if (slot === "RANGED") continue;
    const it = bySlot.get(slot === "OFF_HAND" && fillsBothHands ? "MAIN_HAND" : slot);
    const level = it ? itemLevels.get(it.item.id) : 0;
    if (level === undefined) continue;
    total += level;
    slots++;
    if (it) known++;
  }
  return known > 0 ? total / slots : null;
}

const present = (lines: (string | null | undefined)[]): string[] => lines.filter((l): l is string => !!l);

function mapItemTooltip(it: ForeverEquippedItem): ForeverItemTooltip {
  const statLines = (equipBonus: boolean) =>
    present((it.stats ?? []).filter((s) => !!s.is_equip_bonus === equipBonus).map((s) => s.display?.display_string));
  const transmog = it.transmog?.item?.name;
  return {
    binding: it.binding?.name ?? null,
    inventoryType: it.inventory_type?.name ?? null,
    subclass: it.is_subclass_hidden ? null : (it.item_subclass?.name ?? null),
    weapon: present([
      it.weapon?.damage?.display_string,
      it.weapon?.attack_speed?.display_string,
      it.weapon?.dps?.display_string,
    ]),
    armor: it.armor?.display?.display_string ?? null,
    stats: statLines(false),
    effects: [...statLines(true), ...present((it.spells ?? []).map((s) => s.description))],
    durability: it.durability?.display_string ?? null,
    requiredLevel: it.requirements?.level?.display_string ?? null,
    // Blizzard also sends one for an item showing its own look.
    transmog: transmog && transmog !== it.name ? transmog : null,
    set: it.set ? (it.set.display_string ?? it.set.item_set.name) : null,
    setBonuses: present((it.set?.effects ?? []).filter((e) => e.is_active).map((e) => e.display_string)),
  };
}

export function mapForeverGear(
  equipment: ForeverEquipment,
  enchantableSlots: string[],
  itemLevels: ReadonlyMap<number, number> = new Map(),
  className: string | null = null
): ForeverGear {
  const bySlot = new Map(equipment.equipped_items.map((it) => [it.slot.type, it]));

  const mapSlot = (slot: string): ForeverGearItem[] => {
    const it = bySlot.get(slot);
    if (!it) return [];
    const enchant = permanentEnchant(it);
    const level = itemLevels.get(it.item.id);
    return [
      {
        slot,
        name: it.name,
        quality: it.quality.type,
        iconUrl: it.iconUrl ?? null,
        itemLevel: level ?? null,
        enchantable: isEnchantable(it, enchantableSlots),
        enchant: enchant ? enchant.display_string.replace(/^Enchanted:\s*/i, "") : null,
        gearScore: level === undefined ? null : itemGearScore(it, level),
        tooltip: mapItemTooltip(it),
      },
    ];
  };
  const items = GEAR_SLOTS.flatMap(mapSlot);

  const enchantable = items.filter((i) => i.enchantable);
  return {
    items,
    cosmetics: COSMETIC_SLOTS.flatMap(mapSlot),
    itemLevel: averageItemLevel(bySlot, itemLevels),
    gearScore: gearScore(equipment.equipped_items, itemLevels, className),
    itemLevelCount: items.filter((i) => i.itemLevel !== null).length,
    filledSlots: items.length,
    twoHanded: isTwoHander(bySlot.get("MAIN_HAND")),
    enchantableSlots: enchantable.length,
    enchantedSlots: enchantable.filter((i) => i.enchant).length,
  };
}

export function mapForeverProfessions(professions: ForeverProfessions, cap: number): ForeverProfession[] {
  const map = (entries: ForeverProfessions["primaries"], secondary: boolean): ForeverProfession[] =>
    (entries ?? []).flatMap((p) => {
      const tier = (p.tiers ?? []).reduce<NonNullable<typeof p.tiers>[number] | undefined>(
        (best, t) => (t.skill_points > (best?.skill_points ?? -1) ? t : best),
        undefined
      );
      if (!tier) return [];
      return [
        {
          name: p.profession.name,
          skill: tier.skill_points,
          rankCap: tier.max_skill_points,
          // max_skill_points is the trained rank's cap (225 for Artisan
          // in progress), so it can't say "capped" on its own.
          capped: tier.skill_points >= cap,
          secondary,
        },
      ];
    });
  return [...map(professions.primaries, false), ...map(professions.secondaries, true)];
}

function collectStatistics(categories: ForeverStatisticCategory[] | undefined, into: Map<number, number>) {
  for (const c of categories ?? []) {
    for (const s of c.statistics ?? []) into.set(s.id, s.quantity);
    collectStatistics(c.sub_categories, into);
  }
}

/** Criterion id → kills, from the listed achievements' child criteria. A
 *  completed criterion without an amount counts as one kill. */
function collectCriteria(achievements: ForeverAchievements, achievementIds: number[], into: Map<number, number>) {
  const wanted = new Set(achievementIds);
  const walk = (c: ForeverAchievementCriterion | undefined) => {
    if (!c) return;
    const kills = c.is_completed ? Math.max(c.amount ?? 1, 1) : 0;
    into.set(c.id, Math.max(into.get(c.id) ?? 0, kills));
    c.child_criteria?.forEach(walk);
  };
  for (const a of achievements.achievements ?? []) if (wanted.has(a.id)) walk(a.criteria);
}

/** Boss kills per raid, from two sources (see FOREVER_RAIDS):
 *  - a statistic in /achievements/statistics: the character's own kills,
 *    matched by id wherever it sits, so a category rename can't blank it;
 *  - the raid achievement's criteria in /achievements: account-wide, and the
 *    two copies of each achievement are merged (killed in either counts).
 *  A raid whose source endpoint is missing is left out; null if none is left. */
export function mapForeverRaids(
  sources: { statistics?: ForeverAchievementStatistics; achievements?: ForeverAchievements },
  raids: ForeverRaidConfig[]
): ForeverRaid[] | null {
  const quantities = new Map<number, number>();
  if (sources.statistics) collectStatistics(sources.statistics.categories, quantities);
  const out: ForeverRaid[] = [];
  for (const raid of raids) {
    const usesStatistics = raid.bosses.some((b) => b.statisticId !== undefined);
    const usesCriteria = raid.bosses.some((b) => b.statisticId === undefined);
    if ((usesStatistics && !sources.statistics) || (usesCriteria && !sources.achievements)) continue;

    const criteria = new Map<number, number>();
    if (usesCriteria) collectCriteria(sources.achievements!, raid.achievementIds, criteria);
    const bosses = raid.bosses.map((b) => ({
      name: b.name,
      kills:
        b.statisticId !== undefined
          ? Math.round(quantities.get(b.statisticId) ?? 0)
          : Math.max(0, ...(b.criteriaIds ?? []).map((id) => criteria.get(id) ?? 0)),
    }));
    out.push({
      slug: raid.slug,
      name: raid.name,
      bosses,
      killedBosses: bosses.filter((b) => b.kills > 0).length,
      accountWide: usesCriteria,
    });
  }
  return out.length > 0 ? out : null;
}

// Classic power type id for mana.
const POWER_MANA = 0;

export function mapForeverStats(statistics: ForeverStatistics): ForeverStats {
  // Int in the schema. GraphQL fails the whole page on a fraction or on a number
  // past 32 bits, which is what Blizzard's underflows (4294967182) are.
  const whole = (n: number | null | undefined) =>
    n == null || !Number.isFinite(n) || Math.abs(n) > 0x7fffffff ? null : Math.round(n);
  return {
    meleeHit: statistics.melee_hit?.value ?? null,
    rangedHit: statistics.ranged_hit?.value ?? null,
    spellHit: statistics.spell_hit?.value ?? null,
    // armor.base underflows to 4294967182 on some characters; defense uses
    // the same {base, effective} shape, so read effective throughout.
    defense: whole(statistics.defense?.effective),
    health: whole(statistics.health),
    mana: statistics.power_type?.id === POWER_MANA ? whole(statistics.power) : null,
    armor: whole(statistics.armor?.effective),
    dodge: statistics.dodge?.value ?? null,
    parry: statistics.parry?.value ?? null,
    block: statistics.block?.value ?? null,
    meleeCrit: statistics.melee_crit?.value ?? null,
    rangedCrit: statistics.ranged_crit?.value ?? null,
    spellCrit: statistics.spell_crit?.value ?? null,
    expertise: statistics.expertise ?? null,
    attackPower: whole(statistics.attack_power),
    rangedAttackPower: whole(statistics.ranged_attack_power),
    mainHandDps: statistics.main_hand_dps ?? null,
    spellPower: whole(statistics.spell_power),
    healingPower: whole(statistics.spell_healing),
    strength: whole(statistics.strength?.effective),
    agility: whole(statistics.agility?.effective),
    stamina: whole(statistics.stamina?.effective),
    intellect: whole(statistics.intellect?.effective),
    spirit: whole(statistics.spirit?.effective),
    fireResistance: whole(statistics.fire_resistance?.effective),
    natureResistance: whole(statistics.nature_resistance?.effective),
    frostResistance: whole(statistics.frost_resistance?.effective),
    shadowResistance: whole(statistics.shadow_resistance?.effective),
    arcaneResistance: whole(statistics.arcane_resistance?.effective),
  };
}

const CAP_LABELS: Record<ForeverCapConfig["stat"], string> = {
  melee_hit: "Melee hit",
  ranged_hit: "Ranged hit",
  spell_hit: "Spell hit",
  defense: "Defense",
};

const CAP_STAT: Record<ForeverCapConfig["stat"], Exclude<keyof ForeverStats, "__typename">> = {
  melee_hit: "meleeHit",
  ranged_hit: "rangedHit",
  spell_hit: "spellHit",
  defense: "defense",
};

/**
 * The verdict and its check tiles. Only checks that can fail and have data
 * to judge appear: enchants (needs gear), caps (needs a FOREVER_CAPS row for
 * the class/spec — step 5 fills the table), attunement (needs quest ids for
 * the target raid — also step 5).
 */
export function deriveReadiness(
  input: {
    className: string | null;
    spec: string | null;
    gear: ForeverGear | null;
    stats: ForeverStats | null;
    quests: ForeverCompletedQuests | null;
  },
  rules: ForeverRules
): ForeverReadiness {
  const checks: ForeverCheck[] = [];
  const target = rules.raids.find((r) => r.slug === rules.targetRaid);

  if (input.gear && input.gear.enchantableSlots > 0) {
    const bare = input.gear.items.filter((i) => i.enchantable && !i.enchant).map((i) => i.slot);
    checks.push({
      kind: "ENCHANTS",
      label: "Enchants",
      passed: bare.length === 0,
      value: String(input.gear.enchantedSlots),
      target: `/ ${input.gear.enchantableSlots} slots`,
      gaps: bare.length,
      missing: bare,
    });
  }

  // Seam for step 5: FOREVER_CAPS is empty until the cap table lands.
  if (input.stats && input.className) {
    for (const cap of rules.caps) {
      if (cap.class.toLowerCase() !== input.className.toLowerCase()) continue;
      if (cap.spec && cap.spec.toLowerCase() !== input.spec?.toLowerCase()) continue;
      const value = input.stats[CAP_STAT[cap.stat]];
      if (value == null) continue;
      const passed = value >= cap.target;
      const isHit = cap.stat !== "defense";
      checks.push({
        kind: "CAP",
        label: CAP_LABELS[cap.stat],
        passed,
        value: isHit ? `${value.toFixed(1)}%` : String(value),
        target: isHit ? `/ ${cap.target}% cap` : `/ ${cap.target}`,
        gaps: passed ? 0 : 1,
        missing: passed ? [] : [cap.stat],
      });
    }
  }

  // Seam for step 5: no attunement quest ids are configured yet.
  if (target && target.attunementQuestIds.length > 0 && input.quests) {
    const done = new Set((input.quests.quests ?? []).map((q) => q.id));
    const passed = target.attunementQuestIds.some((id) => done.has(id));
    checks.push({
      kind: "ATTUNEMENT",
      label: "Attunement",
      passed,
      value: passed ? "Done" : "Missing",
      target: target.name,
      gaps: passed ? 0 : 1,
      missing: passed ? [] : [target.slug],
    });
  }

  return {
    targetRaid: target?.name ?? rules.targetRaid,
    levelCap: rules.maxLevel,
    gaps: checks.reduce((sum, c) => sum + c.gaps, 0),
    checks,
  };
}

/** The whole page from one character's endpoints. Every section but identity
 *  is null when its endpoint failed and nothing was cached. */
export function mapForeverCharacter(
  bundle: ForeverBundle,
  key: { region: string; slug: string },
  rules: ForeverRules = DEFAULT_FOREVER_RULES
): ForeverCharacter {
  const { profile } = bundle;
  const build = bundle.specializations ? mapForeverBuild(bundle.specializations) : null;
  const stats = bundle.statistics ? mapForeverStats(bundle.statistics) : null;
  const className = profile.character_class?.name ?? null;
  const gear = bundle.equipment
    ? mapForeverGear(bundle.equipment, rules.enchantableSlots, bundle.itemLevels, className)
    : null;

  return {
    slug: key.slug,
    name: profile.name,
    surname: profile.surname,
    region: key.region,
    level: profile.level,
    class: className,
    race: profile.race?.name ?? null,
    guild: profile.guild?.name ?? null,
    ruleset: profile.ruleset?.name ?? null,
    avatarUrl: mapAvatarUrl(bundle.media),
    renderUrl: mapRenderUrl(bundle.media),
    armoryUrl: foreverArmoryUrl(key.region, key.slug),
    fetchedAt: bundle.fetchedAt,
    build,
    gear,
    professions: bundle.professions ? mapForeverProfessions(bundle.professions, rules.professionCap) : null,
    raids: mapForeverRaids({ statistics: bundle.achievement_statistics, achievements: bundle.achievements }, rules.raids),
    stats,
    readiness: deriveReadiness(
      { className, spec: build?.spec ?? null, gear, stats, quests: bundle.quests ?? null },
      rules
    ),
  };
}
