import { useQuery } from "@tanstack/react-query";
import { graphql } from "../graphql";
import { execute } from "../api/graphqlClient";
import { ForeverCharacterQuery, ForeverCharacterQueryVariables } from "../graphql/graphql";

/** Exactly what the Forever page selects. Null = no public profile. */
export type ForeverCharacterData = NonNullable<ForeverCharacterQuery["foreverCharacter"]>;
export type ForeverGearItemData = NonNullable<ForeverCharacterData["gear"]>["items"][number];
export type ForeverCheckData = ForeverCharacterData["readiness"]["checks"][number];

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
      armoryUrl
      fetchedAt
      build {
        spec
        totalPoints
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
        totalSlots
        enchantableSlots
        enchantedSlots
        items {
          slot
          itemId
          name
          quality
          iconUrl
          itemLevel
          enchantable
          enchant
        }
        tierSets {
          name
          equippedCount
        }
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
        targetRaid
        levelCap
        gaps
        checks {
          kind
          label
          passed
          value
          target
          gaps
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
