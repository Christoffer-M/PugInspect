import { gql } from "graphql-tag";

/**
 * WoW: Forever (Classic+, level 60). Its own query and types: the retail
 * Character is built on realm, M+ and parses, none of which Forever has. Nothing here is shared with the retail schema.
 */
export const foreverTypedefs = gql`
  extend type Query {
    """
    A Forever character by region and \`first-surname\` (any case; a space works
    as the separator too). Null when Blizzard has no public profile: the
    character is below level 10 or has never logged out, or the player turned
    off Battle.net's "Community Sites and Apps" privacy setting.
    """
    foreverCharacter(region: String!, name: String!): ForeverCharacter
  }

  type ForeverCharacter {
    """
    Lowercase \`first-surname\`, the URL and API key.
    """
    slug: String!
    name: String!
    surname: String!
    region: String!
    level: Int!
    class: String
    race: String
    guild: String
    """
    PvP / Normal / Roleplay / Roleplay PvP. A label only: names are unique per region.
    """
    ruleset: String
    """
    Null until Blizzard renders it (can take hours after a character first appears).
    """
    avatarUrl: String
    """
    The character in their current gear, full body on a transparent 1600x1200
    canvas. Null under the same conditions as avatarUrl.
    """
    renderUrl: String
    """
    Blizzard's Forever armory page. Only valid for a character the API found:
    an unknown name gives a 500 page there, not a 404.
    """
    armoryUrl: String!
    """
    Unix seconds of the profile snapshot.
    """
    fetchedAt: Int!
    """
    Null when the endpoint failed and nothing was cached.
    """
    build: ForeverBuild
    gear: ForeverGear
    professions: [ForeverProfession!]
    raids: [ForeverRaid!]
    stats: ForeverStats
    readiness: ForeverReadiness!
  }

  type ForeverBuild {
    """
    The talent tree with the most points in the active group; null with no points spent.
    """
    spec: String
    trees: [ForeverTalentTree!]!
  }

  type ForeverTalentTree {
    name: String!
    points: Int!
  }

  type ForeverGear {
    items: [ForeverGearItem!]!
    """
    Shirt and tabard. Kept out of items: no count, average or check includes them.
    """
    cosmetics: [ForeverGearItem!]!
    """
    Average item level as the game's character panel shows it: no ranged weapon,
    empty slots as 0. Null when no item's level is known, approximate when
    itemLevelCount is below filledSlots.
    """
    itemLevel: Float
    """
    GearScore as the TacoTip addon computes it. Counts only items whose level is
    known, so it is a minimum when itemLevelCount is below filledSlots.
    """
    gearScore: Int
    """
    How many of the filled slots have a known item level.
    """
    itemLevelCount: Int!
    """
    Equipped slots, shirt and tabard excluded.
    """
    filledSlots: Int!
    """
    A two-hander in the main hand: an empty off hand is by design.
    """
    twoHanded: Boolean!
    """
    Equipped items the enchant check expects an enchant on.
    """
    enchantableSlots: Int!
    enchantedSlots: Int!
  }

  type ForeverGearItem {
    """
    Blizzard slot token: HEAD, BACK, MAIN_HAND, …
    """
    slot: String!
    name: String!
    """
    Blizzard quality token: RARE, EPIC, …
    """
    quality: String!
    iconUrl: String
    """
    Null for an item too new to be in our copy of the game's item table.
    """
    itemLevel: Int
    """
    Whether the enchant check expects an enchant in this slot.
    """
    enchantable: Boolean!
    """
    The enchant as Blizzard words it, without the "Enchanted: " prefix.
    """
    enchant: String
    """
    The item's own GearScore, before the hunter and two-hander weighting the
    character's total applies. Null when the item level is unknown.
    """
    gearScore: Int
    tooltip: ForeverItemTooltip!
  }

  """
  The in-game tooltip's lines, as Blizzard words them.
  """
  type ForeverItemTooltip {
    binding: String
    """
    Where it goes, e.g. "Legs" or "One-Hand".
    """
    inventoryType: String
    """
    Armor or weapon type, e.g. "Plate". Null where the game hides it.
    """
    subclass: String
    """
    Damage, speed and damage per second; empty for anything but a weapon.
    """
    weapon: [String!]!
    armor: String
    stats: [String!]!
    """
    The green lines: equip bonuses, then Equip / Use / Chance on hit effects.
    """
    effects: [String!]!
    durability: String
    requiredLevel: String
    """
    Name of the item it is transmogrified to, null when it shows its own look.
    """
    transmog: String
    """
    Set name with its count, e.g. "Battlegear of Valor (3/8)".
    """
    set: String
    """
    Only the set bonuses the character has active.
    """
    setBonuses: [String!]!
  }

  type ForeverProfession {
    name: String!
    skill: Int!
    """
    Cap of the rank the character has trained (e.g. 225), not the game's cap.
    """
    rankCap: Int!
    """
    At the game's profession cap (300).
    """
    capped: Boolean!
    secondary: Boolean!
  }

  type ForeverRaid {
    slug: String!
    name: String!
    bosses: [ForeverRaidBoss!]!
    killedBosses: Int!
    """
    True when the kills come from the raid's account-wide achievement: another
    character on the same account may have made them, and there is no date.
    False for the character's own kill statistics (Onyxia).
    """
    accountWide: Boolean!
  }

  type ForeverRaidBoss {
    name: String!
    """
    Kills: the character's own from a statistic, or the account's from the
    raid achievement's criterion.
    """
    kills: Int!
  }

  """
  Character stats as Blizzard reports them, talents and gear included. Hit,
  crit, dodge, parry and block are percentages.
  """
  type ForeverStats {
    meleeHit: Float
    rangedHit: Float
    spellHit: Float
    defense: Int
    health: Int
    """
    Null for classes without mana.
    """
    mana: Int
    armor: Int
    dodge: Float
    parry: Float
    block: Float
    meleeCrit: Float
    rangedCrit: Float
    spellCrit: Float
    expertise: Float
    attackPower: Int
    rangedAttackPower: Int
    mainHandDps: Float
    spellPower: Int
    healingPower: Int
    strength: Int
    agility: Int
    stamina: Int
    intellect: Int
    spirit: Int
    fireResistance: Int
    natureResistance: Int
    frostResistance: Int
    shadowResistance: Int
    arcaneResistance: Int
  }

  type ForeverReadiness {
    """
    The raid the checks are measured against.
    """
    targetRaid: String!
    """
    The game's level cap; below it the checks are early.
    """
    levelCap: Int!
    """
    Sum of the checks' gaps.
    """
    gaps: Int!
    """
    Only checks that can fail and have data: no tile that is green for everyone.
    """
    checks: [ForeverCheck!]!
  }

  enum ForeverCheckKind {
    ENCHANTS
    CAP
    ATTUNEMENT
  }

  type ForeverCheck {
    kind: ForeverCheckKind!
    label: String!
    passed: Boolean!
    """
    What the character has, e.g. "8" or "8.0%".
    """
    value: String!
    """
    What it is measured against, e.g. "/ 10 slots" or "/ 9% cap".
    """
    target: String!
    """
    How many gaps this check contributes to the verdict.
    """
    gaps: Int!
    """
    What is missing, e.g. the bare slots' tokens for ENCHANTS.
    """
    missing: [String!]!
  }
`;
