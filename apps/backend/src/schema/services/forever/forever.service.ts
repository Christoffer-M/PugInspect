import { trace } from "@opentelemetry/api";
import { GraphQLError } from "graphql";
import { BlizzardService } from "../blizzard/blizzard.services.js";
import { persistForeverSnapshots, readForeverItemLevels, readForeverSnapshots, type ForeverKey, type ForeverSnapshotRow } from "../../../db/forever.js";
import { createLogger } from "../../utils/logger.js";
import { dedupeInFlight } from "../../utils/helpers.js";
import { markCache, markStale, withSpan } from "../../utils/spans.js";
import { isMissingCharacter, markMissingCharacter } from "../../utils/missingCharacters.js";
import { VALID_REGIONS } from "../../utils/regions.js";
import { GEAR_SLOTS } from "./forever.mapper.js";
import type { ForeverBundle, ForeverProfile, ForeverSnapshotData, ForeverSnapshotKind } from "./model.js";

const logger = createLogger({ service: "Forever" });

// Same bound as the retail Blizzard calls: with in-flight dedup a hung fetch
// would otherwise hang every joined caller.
const UPSTREAM_TIMEOUT_MS = 10_000;

/** Path under /profile/wow/character/{first}-{surname} per snapshot kind. */
const ENDPOINTS: Record<ForeverSnapshotKind, string> = {
  profile: "",
  equipment: "/equipment",
  media: "/character-media",
  statistics: "/statistics",
  achievement_statistics: "/achievements/statistics",
  achievements: "/achievements",
  specializations: "/specializations",
  professions: "/professions",
  quests: "/quests/completed",
};
const KINDS = Object.keys(ENDPOINTS) as ForeverSnapshotKind[];

export const foreverProfileNamespace = (region: string) => `profile-forever-${region}`;
export const foreverStaticNamespace = (region: string) => `static-forever-${region}`;

export function foreverCharacterUrl(region: string, slug: string, kind: ForeverSnapshotKind): string {
  return `https://${region}.api.blizzard.com/profile/wow/character/${encodeURIComponent(slug)}${ENDPOINTS[kind]}?namespace=${foreverProfileNamespace(region)}&locale=en_US`;
}

/**
 * "Rhenna Thornvale", "rhenna-thornvale" or " RHENNA  Thornvale " →
 * "rhenna-thornvale". Forever characters are realmless and keyed by first name
 * plus surname, so anything without both halves can't name one: null.
 */
export function foreverSlug(input: string): string | null {
  const parts = input.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
  if (parts.length < 2) return null;
  const slug = parts.join("-");
  return slug.length <= 100 ? slug : null;
}

/** Negative-cache key. The `forever:` prefix can't collide with a retail
 *  `region:realm:name` key: no region is called "forever". */
const missingKey = (key: ForeverKey) => `forever:${key.region}:${key.name}`;

function bundleFromRows(rows: ForeverSnapshotRow[]): ForeverBundle | null {
  const profile = rows.find((r) => r.kind === "profile");
  if (!profile) return null;
  const bundle: Record<string, unknown> = { fetchedAt: profile.fetchedAt };
  for (const r of rows) if (r.kind in ENDPOINTS) bundle[r.kind] = r.data;
  return bundle as ForeverBundle;
}

type Fetched = { status: number; data?: unknown };

export class ForeverService {
  private static readonly inFlight = new Map<string, Promise<ForeverBundle | null>>();

  /** A Forever character's endpoints, from the DB cache (1 h) or Blizzard.
   *  Null when Blizzard has no public profile for the name. */
  static async getCharacter(regionInput: string, nameInput: string): Promise<{ bundle: ForeverBundle; slug: string } | null> {
    const region = regionInput.toLowerCase();
    if (!VALID_REGIONS.has(region)) {
      throw new GraphQLError("Invalid region", { extensions: { code: "BAD_USER_INPUT" } });
    }
    const slug = foreverSlug(nameInput);
    if (!slug) {
      throw new GraphQLError("Forever characters are looked up by first name and surname", {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }
    const key = { region, name: slug };

    const cached = await readForeverSnapshots(key);
    if (cached.some((r) => r.kind === "profile" && !r.expired)) {
      markCache("forever", "hit");
      return { bundle: await this.withItemLevels(bundleFromRows(cached)!), slug };
    }
    markCache("forever", "miss");

    if (isMissingCharacter(missingKey(key))) {
      markCache("forever", "missing");
      return null;
    }

    const bundle = await dedupeInFlight(this.inFlight, `${region}:${slug}`, () => this.fetchBundle(key));
    return bundle ? { bundle: await this.withItemLevels(bundle), slug } : null;
  }

  /** Added on read, not stored with the snapshot, so cached characters pick up
   *  a refreshed item table. Blizzard's own level wins if it ever sends one. */
  private static async withItemLevels(bundle: ForeverBundle): Promise<ForeverBundle> {
    const items = (bundle.equipment?.equipped_items ?? []).filter((it) => GEAR_SLOTS.includes(it.slot.type));
    const itemLevels = await readForeverItemLevels(items.map((it) => it.item.id));
    for (const it of items) if (it.level) itemLevels.set(it.item.id, it.level.value);
    return { ...bundle, itemLevels };
  }

  private static async fetchBundle(key: ForeverKey): Promise<ForeverBundle | null> {
    try {
      // Inside the try: an oauth.battle.net outage must reach the stale fallback.
      const token = await BlizzardService.getToken();
      const settled = await Promise.allSettled(KINDS.map((kind) => this.fetchJson(foreverCharacterUrl(key.region, key.name, kind), token)));

      const profileResult = settled[KINDS.indexOf("profile")]!;
      if (profileResult.status === "rejected") throw profileResult.reason;
      if (profileResult.value.status === 404) {
        // Below level 10, never logged out, or the player's "Community Sites
        // and Apps" setting is off. All authoritative: serve no stale copy
        // either — a player who opted out must disappear.
        markMissingCharacter(missingKey(key));
        return null;
      }
      if (profileResult.value.status !== 200) {
        throw new Error(`Forever profile request failed: ${profileResult.value.status}`);
      }

      const fresh: Partial<ForeverSnapshotData> = {};
      KINDS.forEach((kind, i) => {
        const r = settled[i]!;
        if (r.status === "fulfilled" && r.value.status === 200) {
          (fresh as Record<string, unknown>)[kind] = r.value.data;
        }
      });
      const profile = fresh.profile as ForeverProfile;

      if (fresh.equipment) {
        const items = fresh.equipment.equipped_items;
        await withSpan("blizzard.item_icons", {}, async () => {
          const misses = await BlizzardService.resolveItemIcons(items, token, foreverStaticNamespace(key.region));
          trace.getActiveSpan()?.setAttribute("app.blizzard.icon_misses", misses);
        });
      }

      const fetchedAt = Math.floor(Date.now() / 1000);
      await persistForeverSnapshots(
        key,
        profile,
        Object.entries(fresh).map(([kind, data]) => ({ kind: kind as ForeverSnapshotKind, data })),
        fetchedAt
      );

      // A failed side endpoint (character-media can 404 for hours after a
      // character first appears) keeps its last good snapshot rather than
      // blanking the panel.
      const failed = KINDS.filter((k) => !(k in fresh));
      let older: Partial<ForeverSnapshotData> = {};
      if (failed.length > 0) {
        logger.warn("Forever endpoints failed (non-fatal)", { region: key.region, name: key.name, failed });
        const rows = await readForeverSnapshots(key);
        older = Object.fromEntries(rows.filter((r) => failed.includes(r.kind)).map((r) => [r.kind, r.data]));
      }

      return { ...older, ...fresh, profile, fetchedAt };
    } catch (error) {
      trace.getActiveSpan()?.recordException(error as Error);

      const stale = bundleFromRows(await readForeverSnapshots(key));
      if (stale) {
        markStale("forever", stale.fetchedAt);
        return stale;
      }
      logger.error("Forever lookup failed", { region: key.region, name: key.name, error: String(error) });
      throw new GraphQLError("Failed to fetch Forever character from Blizzard", {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }

  private static async fetchJson(url: string, token: string): Promise<Fetched> {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (res.status !== 200) return { status: res.status };
    return { status: 200, data: await res.json() };
  }
}
