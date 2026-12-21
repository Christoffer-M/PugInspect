// GENERATED FILE — do not edit by hand.
// Regenerate with `pnpm season:update` (or `--forever-only`) from the
// FOREVER_* inputs in scripts/season-config.mts, then review the diff.
// SEASON-CONFIG: WoW: Forever readiness rules (enchant slots, raids, caps).

export type ForeverRaidConfig = {
  slug: string;
  name: string;
  /** The raid's account-wide "Conqueror of …" achievement ids (both copies). */
  achievementIds: number[];
  /** Read from the statistic (own kills) or else the achievement criteria (account-wide). */
  bosses: { name: string; statisticId?: number; criteriaIds?: number[] }[];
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
    "slug": "the-barrow-deeps",
    "name": "The Barrow Deeps",
    "achievementIds": [
      62035,
      64020
    ],
    "bosses": [
      {
        "name": "Deepscar Matriarch",
        "criteriaIds": [
          230806,
          234187
        ]
      },
      {
        "name": "Khalith the Dreadspinner",
        "criteriaIds": [
          230802,
          234183
        ]
      },
      {
        "name": "Elder Tangleclaw",
        "criteriaIds": [
          230801,
          234182
        ]
      },
      {
        "name": "Well of Sorrow",
        "criteriaIds": [
          230804,
          234185
        ]
      },
      {
        "name": "Amethrax",
        "criteriaIds": [
          230803,
          234184
        ]
      },
      {
        "name": "Del'lynar Songwood",
        "criteriaIds": [
          230805,
          234186
        ]
      },
      {
        "name": "Ravus and Darlissa",
        "criteriaIds": [
          230807,
          234188
        ]
      },
      {
        "name": "Sonya Darkhallow",
        "criteriaIds": [
          230800,
          234181
        ]
      }
    ],
    "attunementQuestIds": []
  },
  {
    "slug": "hyjal-summit",
    "name": "Hyjal Summit",
    "achievementIds": [
      62034,
      64019
    ],
    "bosses": [
      {
        "name": "Bandalar",
        "criteriaIds": [
          230812,
          234167
        ]
      },
      {
        "name": "Ancient of Decay",
        "criteriaIds": [
          230813,
          234168
        ]
      },
      {
        "name": "Time-Lost Battalion",
        "criteriaIds": [
          230814,
          234169
        ]
      },
      {
        "name": "Sylvestris Dusksong",
        "criteriaIds": [
          230815,
          234170
        ]
      },
      {
        "name": "Old Gloomlurker",
        "criteriaIds": [
          230816,
          234171
        ]
      },
      {
        "name": "Gharalis the Abyssal",
        "criteriaIds": [
          230817,
          234172
        ]
      },
      {
        "name": "Kathris the Haunted",
        "criteriaIds": [
          230818,
          234173
        ]
      },
      {
        "name": "Anara Chillwind",
        "criteriaIds": [
          230819,
          234174
        ]
      },
      {
        "name": "Elder Minderel",
        "criteriaIds": [
          230820,
          234175
        ]
      },
      {
        "name": "Tracker Stillwind",
        "criteriaIds": [
          230821,
          234176
        ]
      },
      {
        "name": "Council of Thorns",
        "criteriaIds": [
          230822,
          234177
        ]
      },
      {
        "name": "Nythus the Dreambound",
        "criteriaIds": [
          230823,
          234178
        ]
      },
      {
        "name": "The Wild King",
        "criteriaIds": [
          230824,
          234179
        ]
      }
    ],
    "attunementQuestIds": []
  },
  {
    "slug": "onyxias-lair",
    "name": "Onyxia's Lair",
    "achievementIds": [
      684,
      64030
    ],
    "bosses": [
      {
        "name": "Onyxia",
        "statisticId": 1098
      }
    ],
    "attunementQuestIds": []
  }
];

export const FOREVER_TARGET_RAID = "the-barrow-deeps";

export const FOREVER_CAPS: ForeverCapConfig[] = [];
