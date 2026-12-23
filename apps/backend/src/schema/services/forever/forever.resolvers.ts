import type { ForeverCharacter, QueryForeverCharacterArgs } from "@repo/graphql-types";
import { ForeverService } from "./forever.service.js";
import { mapForeverCharacter } from "./forever.mapper.js";

export default {
  Query: {
    foreverCharacter: async (_: unknown, args: QueryForeverCharacterArgs): Promise<ForeverCharacter | null> => {
      const found = await ForeverService.getCharacter(args.region, args.name);
      if (!found) return null;
      return mapForeverCharacter(found.bundle, { region: args.region.toLowerCase(), slug: found.slug });
    },
  },
};
