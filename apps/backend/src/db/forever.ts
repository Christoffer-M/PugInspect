import { and, eq, inArray, max, sql } from "drizzle-orm";
import { getDb } from "./index.js";
import { foreverCharacters, foreverItemLevels, foreverSnapshots } from "./schema.js";
import type { ForeverProfile, ForeverSnapshotKind } from "../schema/services/forever/model.js";
import { createLogger } from "../schema/utils/logger.js";

const logger = createLogger({ service: "DBForever" });

/** Gear changes per loot drop and a raid lead wants today's enchants; the
 *  Forever landing page promises "refreshed hourly". */
export const FOREVER_CACHE_TTL_SECONDS = 3_600;

export type ForeverKey = { region: string; name: string };

export type ForeverSnapshotRow = {
  kind: ForeverSnapshotKind;
  data: unknown;
  /** Unix seconds. */
  fetchedAt: number;
  expired: boolean;
};

/** Every stored snapshot for one character, fresh and expired alike — the
 *  service decides what to serve. A DB failure reads as "nothing cached". */
export async function readForeverSnapshots(key: ForeverKey): Promise<ForeverSnapshotRow[]> {
  try {
    const rows = await getDb()
      .select({
        kind: foreverSnapshots.kind,
        data: foreverSnapshots.rawData,
        fetchedAt: foreverSnapshots.fetchedAt,
        expiresAt: foreverSnapshots.expiresAt,
      })
      .from(foreverSnapshots)
      .innerJoin(foreverCharacters, eq(foreverSnapshots.characterId, foreverCharacters.id))
      .where(and(eq(foreverCharacters.region, key.region), eq(foreverCharacters.name, key.name)));

    const now = Date.now();
    return rows.map((r) => ({
      kind: r.kind as ForeverSnapshotKind,
      data: r.data,
      fetchedAt: Math.floor(r.fetchedAt.getTime() / 1000),
      expired: r.expiresAt.getTime() <= now,
    }));
  } catch (err) {
    logger.error("DB cache read failed (forever)", { key, error: String(err) });
    return [];
  }
}

/** Upserts the character and one snapshot row per fetched endpoint. Cache
 *  writes are non-fatal: failures are logged, never thrown. */
export async function persistForeverSnapshots(
  key: ForeverKey,
  profile: ForeverProfile,
  snapshots: { kind: ForeverSnapshotKind; data: unknown }[],
  fetchedAt: number
): Promise<void> {
  try {
    const db = getDb();
    const identity = {
      surname: profile.surname ?? null,
      ruleset: profile.ruleset?.name ?? null,
      class: profile.character_class?.name ?? null,
      level: profile.level ?? null,
      updatedAt: new Date(),
    };
    const [character] = await db
      .insert(foreverCharacters)
      .values({ region: key.region, name: key.name, ...identity })
      .onConflictDoUpdate({ target: [foreverCharacters.region, foreverCharacters.name], set: identity })
      .returning({ id: foreverCharacters.id });

    if (snapshots.length === 0) return;
    const fetchedAtDate = new Date(fetchedAt * 1000);
    const expiresAtDate = new Date((fetchedAt + FOREVER_CACHE_TTL_SECONDS) * 1000);
    await db
      .insert(foreverSnapshots)
      .values(
        snapshots.map((s) => ({
          characterId: character!.id,
          kind: s.kind,
          fetchedAt: fetchedAtDate,
          expiresAt: expiresAtDate,
          rawData: s.data,
        }))
      )
      .onConflictDoUpdate({
        target: [foreverSnapshots.characterId, foreverSnapshots.kind],
        set: {
          fetchedAt: sql`excluded.fetched_at`,
          expiresAt: sql`excluded.expires_at`,
          rawData: sql`excluded.raw_data`,
        },
      });
  } catch (err) {
    logger.error("DB cache write failed (forever)", { key, error: String(err) });
  }
}

export type ForeverItemLevel = { itemId: number; level: number };

/** Saved item levels for the given ids. A DB failure reads as "none saved". */
export async function readForeverItemLevels(itemIds: number[]): Promise<Map<number, number>> {
  if (itemIds.length === 0) return new Map();
  try {
    const rows = await getDb()
      .select({ itemId: foreverItemLevels.itemId, level: foreverItemLevels.level })
      .from(foreverItemLevels)
      .where(inArray(foreverItemLevels.itemId, itemIds));
    return new Map(rows.map((r) => [r.itemId, r.level]));
  } catch (err) {
    logger.error("DB read failed (forever item levels)", { error: String(err) });
    return new Map();
  }
}

/** When the item table was last loaded; null when it never was. */
export async function foreverItemLevelsUpdatedAt(): Promise<Date | null> {
  const [row] = await getDb().select({ at: max(foreverItemLevels.updatedAt) }).from(foreverItemLevels);
  return row?.at ?? null;
}

/** Rows per INSERT: Postgres takes at most 65,535 parameters in one statement. */
const ITEM_LEVEL_BATCH = 5_000;

/** Upserts the whole item table in one transaction, so a failure half-way
 *  can't leave it looking fresh. Throws: the refresh job logs and retries. */
export async function persistForeverItemLevels(items: ForeverItemLevel[]): Promise<void> {
  const updatedAt = new Date();
  await getDb().transaction(async (tx) => {
    for (let i = 0; i < items.length; i += ITEM_LEVEL_BATCH) {
      await tx
        .insert(foreverItemLevels)
        .values(items.slice(i, i + ITEM_LEVEL_BATCH).map((it) => ({ ...it, updatedAt })))
        .onConflictDoUpdate({
          target: foreverItemLevels.itemId,
          set: { level: sql`excluded.level`, updatedAt: sql`excluded.updated_at` },
        });
    }
  });
}
