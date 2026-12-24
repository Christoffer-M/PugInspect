import { useQuery } from "@tanstack/react-query";
import { graphql } from "../graphql";
import { execute } from "../api/graphqlClient";
import { ForeverCharacterQuery, ForeverCharacterQueryVariables } from "../graphql/graphql";

/** Exactly what the Forever page selects. Null = no public profile. */
export type ForeverCharacterData = NonNullable<ForeverCharacterQuery["foreverCharacter"]>;
export type ForeverStatsData = NonNullable<ForeverCharacterData["stats"]>;
export type ForeverGearItemData = NonNullable<ForeverCharacterData["gear"]>["items"][number];
export type ForeverCheckData = ForeverCharacterData["readiness"]["checks"][number];

/** One query: the backend reads every section from the same snapshot, so
 *  splitting it would save nothing. */
export const ForeverCharacterQueryDoc = graphql(`
  query ForeverCharacter($region: String!, $name: String!) {
    foreverCharacter(region: $region, name: $name) {
      slug
      name
      surname
      region
      level
      class
      race
      guild
      ruleset
      avatarUrl
      renderUrl
      armoryUrl
      fetchedAt
      build {
        spec
        trees {
          name
          points
        }
      }
      gear {
        itemLevel
        gearScore
        itemLevelCount
        filledSlots
        twoHanded
        enchantableSlots
        enchantedSlots
        items {
          slot
          name
          quality
          iconUrl
          itemLevel
          enchantable
          enchant
          gearScore
          tooltip {
            binding
            inventoryType
            subclass
            weapon
            armor
            stats
            effects
            durability
            requiredLevel
            transmog
            set
            setBonuses
          }
        }
        cosmetics {
          slot
          name
          quality
          iconUrl
          itemLevel
          enchantable
          enchant
          gearScore
          tooltip {
            binding
            inventoryType
            subclass
            weapon
            armor
            stats
            effects
            durability
            requiredLevel
            transmog
            set
            setBonuses
          }
        }
      }
      stats {
        meleeHit
        rangedHit
        spellHit
        defense
        health
        mana
        armor
        dodge
        parry
        block
        meleeCrit
        rangedCrit
        spellCrit
        expertise
        attackPower
        rangedAttackPower
        mainHandDps
        spellPower
        healingPower
        strength
        agility
        stamina
        intellect
        spirit
        fireResistance
        natureResistance
        frostResistance
        shadowResistance
        arcaneResistance
      }
      professions {
        name
        skill
        rankCap
        capped
        secondary
      }
      raids {
        slug
        name
        killedBosses
        accountWide
        bosses {
          name
          kills
        }
      }
      readiness {
        levelCap
        gaps
        checks {
          kind
          label
          passed
          value
          target
          missing
        }
      }
    }
  }
`);

export const foreverCharacterKey = (region: string, slug: string) => [
  "foreverCharacter",
  region.toLowerCase(),
  slug.toLowerCase(),
];

export const useForeverCharacterQuery = ({ region, slug }: { region: string; slug: string }) =>
  useQuery({
    queryKey: foreverCharacterKey(region, slug),
    retry: false,
    queryFn: async (): Promise<ForeverCharacterData | null> => {
      const response = await execute<ForeverCharacterQuery, ForeverCharacterQueryVariables>(
        ForeverCharacterQueryDoc,
        { region, name: slug },
      );
      return response.foreverCharacter ?? null;
    },
    // The server caches an hour; a page left open shouldn't refetch sooner.
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60,
  });
