// ---------------------------------------------------------------------------
// WoW: Forever profile API shapes, written from the live samples in
// __fixtures__/ (2026-12-19). Only the fields we read are modeled.
//
// What differs from retail: no realm anywhere (characters are `first-surname`
// per region), no active_spec, no item level on the profile or on any item
// (itemLevels.ts loads those from the game's own item table).
// ---------------------------------------------------------------------------

interface Link {
  href: string;
}

interface Named {
  name: string;
  id: number;
}

interface Typed {
  type: string;
  name: string;
}

export interface ForeverProfile {
  id: number;
  name: string;
  surname: string;
  /** "First Surname" */
  name_search?: string;
  level: number;
  gender?: Typed;
  race?: Named;
  character_class?: Named;
  /** Realmless: {name, id, slug, faction}. */
  guild?: { name: string; id: number; slug?: string };
  ruleset?: Named;
  /** Only present when the character has set one. */
  active_title?: { name: string; id: number; display_string?: string };
  last_login_timestamp?: number;
}

export interface ForeverEnchantment {
  display_string: string;
  enchantment_id?: number;
  source_item?: Named;
  /** Slot 0 is PERMANENT, 1 TEMPORARY. Buffs such as Windfury Totem come as
   *  slot 8 with no type at all. */
  enchantment_slot?: { id: number; type?: string };
}

interface Displayed {
  display_string: string;
}

export interface ForeverSetEffect extends Displayed {
  required_count: number;
  is_active?: boolean;
}

export interface ForeverEquippedItem {
  item: { id: number };
  slot: Typed;
  name: string;
  /** Not sent for Forever as of 2026-12. Retail has it; read it if it appears. */
  level?: { value: number };
  quality: Typed;
  media: { key: Link; id: number };
  item_class?: Named;
  item_subclass?: Named;
  inventory_type?: Typed;
  /** Set where the game leaves the subclass off the tooltip ("Miscellaneous"). */
  is_subclass_hidden?: boolean;
  enchantments?: ForeverEnchantment[];
  set?: { item_set: Named; display_string?: string; effects?: ForeverSetEffect[] };
  // The tooltip's lines, already worded by Blizzard.
  binding?: Typed;
  armor?: { display?: Displayed };
  weapon?: { damage?: Displayed; attack_speed?: Displayed; dps?: Displayed };
  /** `is_equip_bonus` marks the green lines ("+9 Defense"). */
  stats?: { type: Typed; value: number; is_equip_bonus?: boolean; display?: Displayed }[];
  spells?: { spell: Named; description?: string }[];
  durability?: Displayed;
  requirements?: { level?: Displayed };
  transmog?: { item?: Named };
  /** NOT from Blizzard — set by resolveItemIcons before the snapshot is stored. */
  iconUrl?: string | null;
}

export interface ForeverEquipment {
  equipped_items: ForeverEquippedItem[];
}

export interface ForeverMedia {
  assets?: { key: string; value: string }[];
}

interface RatedStat {
  rating_bonus: number;
  value: number;
  rating_normalized: number;
}

interface EffectiveStat {
  base: number;
  effective: number;
}

export interface ForeverStatistics {
  /** Percent, talents included. */
  melee_hit?: RatedStat;
  ranged_hit?: RatedStat;
  spell_hit?: RatedStat;
  melee_crit?: RatedStat;
  ranged_crit?: RatedStat;
  spell_crit?: RatedStat;
  dodge?: RatedStat;
  parry?: RatedStat;
  block?: RatedStat;
  /** Skill points. `base` is 300 at 60; read `effective`. */
  defense?: EffectiveStat;
  /** `base` underflows to 4294967182 on some characters. */
  armor?: EffectiveStat;
  strength?: EffectiveStat;
  agility?: EffectiveStat;
  stamina?: EffectiveStat;
  intellect?: EffectiveStat;
  spirit?: EffectiveStat;
  fire_resistance?: EffectiveStat;
  nature_resistance?: EffectiveStat;
  frost_resistance?: EffectiveStat;
  shadow_resistance?: EffectiveStat;
  arcane_resistance?: EffectiveStat;
  health?: number;
  /** Maximum of `power_type`: mana, or 100 rage or energy. */
  power?: number;
  power_type?: Named;
  expertise?: number;
  attack_power?: number;
  ranged_attack_power?: number;
  spell_power?: number;
  spell_healing?: number;
  /** off_hand_dps exists too, but is filled in for two-handers as well. */
  main_hand_dps?: number;
}

export interface ForeverStatistic {
  id: number;
  name: string;
  quantity: number;
  last_updated_timestamp?: number;
}

export interface ForeverStatisticCategory {
  id: number;
  name: string;
  statistics?: ForeverStatistic[];
  sub_categories?: ForeverStatisticCategory[];
}

export interface ForeverAchievementStatistics {
  categories?: ForeverStatisticCategory[];
}

/** /achievements: account-wide, so another character on the account may have
 *  earned a criterion. Only the fields the raids panel reads. */
export interface ForeverAchievementCriterion {
  id: number;
  is_completed: boolean;
  /** Times the criterion was met (boss kills); missing when never met. */
  amount?: number;
  child_criteria?: ForeverAchievementCriterion[];
}

export interface ForeverAchievements {
  achievements?: {
    id: number;
    achievement: Named;
    criteria?: ForeverAchievementCriterion;
    completed_timestamp?: number;
  }[];
}

export interface ForeverTalentTree {
  specialization: Named;
  specialization_name?: string;
  spent_points: number;
}

export interface ForeverSpecializations {
  specialization_groups?: {
    is_active: boolean;
    specializations: ForeverTalentTree[];
  }[];
}

export interface ForeverProfessionEntry {
  profession: Named;
  tiers?: { skill_points: number; max_skill_points: number; tier?: Named }[];
}

export interface ForeverProfessions {
  primaries?: ForeverProfessionEntry[];
  secondaries?: ForeverProfessionEntry[];
}

export interface ForeverCompletedQuests {
  quests?: Named[];
}

/** Every endpoint the character page reads, by snapshot kind. */
export interface ForeverSnapshotData {
  profile: ForeverProfile;
  equipment: ForeverEquipment;
  media: ForeverMedia;
  statistics: ForeverStatistics;
  achievement_statistics: ForeverAchievementStatistics;
  achievements: ForeverAchievements;
  specializations: ForeverSpecializations;
  professions: ForeverProfessions;
  quests: ForeverCompletedQuests;
}

export type ForeverSnapshotKind = keyof ForeverSnapshotData;

/** One character's endpoints. Only `profile` is required: every other
 *  endpoint is best-effort and its panel reads as unavailable when missing. */
export type ForeverBundle = { profile: ForeverProfile } & Partial<Omit<ForeverSnapshotData, "profile">> & {
  /** Unix seconds of the profile snapshot — "snapshot 14 min ago". */
  fetchedAt: number;
  /** Item id → item level, for the equipped items whose level is known. */
  itemLevels?: ReadonlyMap<number, number>;
};
