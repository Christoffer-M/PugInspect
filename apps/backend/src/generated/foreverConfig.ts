// GENERATED FILE — do not edit by hand.
// Regenerate with `pnpm season:update` (or `--forever-only`) from the
// FOREVER_* inputs in scripts/season-config.mts, then review the diff.
// SEASON-CONFIG: WoW: Forever readiness rules (enchant slots, raids, caps).

export type ForeverRaidConfig = {
  slug: string;
  name: string;
  bosses: { name: string; statisticId: number }[];
  /** Any one of these quest ids completes the attunement. Empty = no check. */
  attunementQuestIds: number[];
};

export type ForeverCapConfig = {
  class: string;
  spec?: string;
  stat: "melee_hit" | "ranged_hit" | "spell_hit" | "defense";
  target: number;
};

export const FOREVER_MAX_LEVEL = 60;

export const FOREVER_PROFESSION_CAP = 300;

export const FOREVER_ENCHANTABLE_SLOTS: string[] = [
  "HEAD",
  "NECK",
  "SHOULDER",
  "BACK",
  "CHEST",
  "WRIST",
  "HANDS",
  "LEGS",
  "FEET",
  "MAIN_HAND",
  "OFF_HAND",
  "RANGED"
];

export const FOREVER_RAIDS: ForeverRaidConfig[] = [
  {
    "slug": "onyxias-lair",
    "name": "Onyxia's Lair",
    "bosses": [
      {
        "name": "Onyxia",
        "statisticId": 1098
      }
    ],
    "attunementQuestIds": []
  }
];

export const FOREVER_TARGET_RAID = "onyxias-lair";

export const FOREVER_CAPS: ForeverCapConfig[] = [];
