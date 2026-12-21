/**
 * SEASON-CONFIG: ALL hand-maintained seasonal inputs live in this file;
 * everything else is fetched from live APIs by update-season-config.mts.
 * After editing, run `pnpm season:update` and review the diff.
 */

// Bump at an expansion boundary (first entry = current, drives M+ seasons
// and defaults).
export const EXPANSIONS = [
  { rioId: 11, name: "Midnight" }, // current
  { rioId: 10, name: "The War Within" }, // previous — raids still shown in profiles
  { rioId: 9, name: "Dragonflight" }, // previous — raids still shown in profiles
];

// Current level cap — gates the frontend's gear-check warnings so leveling
// characters aren't flagged for incomplete enchants/gems.
export const MAX_LEVEL = 90;

// Slots expected to carry a PERMANENT enchant this era (Midnight: helm and
// shoulder enchants returned, cloak and bracer were removed; legs count via
// profession armor kits, which the API reports as enchantments). Verify
// against a well-geared character each season — enchant display strings name
// the slot ("Enchant Helm - …"). OFF_HAND is special-cased in gear.mapper.ts.
export const ENCHANTABLE_SLOTS = [
  "HEAD", "SHOULDER", "CHEST", "LEGS", "FEET", "FINGER_1", "FINGER_2", "MAIN_HAND",
];

// Prettier display names than Raider.IO's, for multi-raid tiers.
export const RAID_DISPLAY_OVERRIDES: Record<string, string> = {
  "tier-mn-1": "The Voidspire, The Dreamrift, March on Quel'Danas",
};

// Known tier-set id blocks. New contiguous runs of exactly 13 item-set ids
// above the newest block are detected automatically and numbered +1 each.
export const TIER_SEED = [
  { from: 1978, to: 1990, tier: 35 }, // Midnight S1 — Voidspire / Dreamrift
  { from: 1919, to: 1931, tier: 34 }, // TWW S3 — Manaforge Omega
  { from: 1867, to: 1879, tier: 33 }, // TWW S2 — Liberation of Undermine
];

// ---------------------------------------------------------------------------
// WoW: Forever (Classic+, level 60). Separate game, separate backend module
// (apps/backend/src/schema/services/forever/). Nothing here is fetched: the
// Forever API has no journal, no M+ and no raid encounters endpoint, so every
// value below is hand-maintained. Emitted to
// apps/backend/src/generated/foreverConfig.ts — `pnpm season:update`, or
// `pnpm season:update --forever-only` to regenerate just that file offline.
// ---------------------------------------------------------------------------

// Level cap. Gates the readiness verdict: below it, gaps are reported but the
// page says the character is still levelling.
export const FOREVER_MAX_LEVEL = 60;

// Profession skill cap. The API's max_skill_points is the cap of the rank the
// character has trained (e.g. 225 for Artisan-in-progress), not this.
export const FOREVER_PROFESSION_CAP = 300;

// Slots the enchant check expects a PERMANENT enchant on. OFF_HAND counts only
// for a shield or a weapon and RANGED only for a bow, gun or crossbow (scopes);
// see forever/forever.mapper.ts. Armor kits and reputation shoulder enchants
// come through as ordinary enchantments and count as enchanted. Forever adds
// neck enchants ("Enchant Necklace - Strength", item 273630; seen on live EU
// characters 2026-12-21). Rings, trinkets and waist had none.
export const FOREVER_ENCHANTABLE_SLOTS = [
  "HEAD", "NECK", "SHOULDER", "BACK", "CHEST", "WRIST", "HANDS", "LEGS", "FEET",
  "MAIN_HAND", "OFF_HAND", "RANGED",
];

// Raids the Raids panel lists, newest first. Kills come from
// /achievements/statistics → "Dungeons & Raids" → "Boss Kills", keyed by
// statistic id. Only raids whose statistic ids were seen in live data belong
// here (Onyxia 1098, verified 2026-12-19). Forever's own raids are missing
// until a character who killed one shows us their statistic ids.
export const FOREVER_RAIDS: {
  slug: string;
  name: string;
  bosses: { name: string; statisticId: number }[];
  /** Quest ids, any one of which completes the attunement. Empty = no check. */
  attunementQuestIds: number[];
}[] = [
  {
    slug: "onyxias-lair",
    name: "Onyxia's Lair",
    bosses: [{ name: "Onyxia", statisticId: 1098 }],
    // 6502 Drakefire Amulet (Alliance) is confirmed in Forever; the Horde
    // chain's final quest is not. Step 5 adds both, with the attunement check.
    attunementQuestIds: [],
  },
];

// The raid readiness is measured against ("Checked against …"). Must be a
// FOREVER_RAIDS slug.
export const FOREVER_TARGET_RAID = "onyxias-lair";

// Hit / defence caps per class and role, checked against /statistics (which
// already includes talents). Empty until step 5: no cap check is shown.
export const FOREVER_CAPS: {
  /** Playable class name as the API spells it ("Warrior"). */
  class: string;
  /** Talent tree name the cap applies to, or omit for every tree. */
  spec?: string;
  stat: "melee_hit" | "ranged_hit" | "spell_hit" | "defense";
  /** Percent for hit, skill points for defense. */
  target: number;
}[] = [];
