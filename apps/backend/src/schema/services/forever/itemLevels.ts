import { trace } from "@opentelemetry/api";
import { BlizzardService } from "../blizzard/blizzard.services.js";
import { persistForeverItemLevels, readForeverItemLevels, type ForeverItemLevel } from "../../../db/forever.js";
import { dedupeInFlight } from "../../utils/helpers.js";
import { createLogger } from "../../utils/logger.js";
import { withSpan } from "../../utils/spans.js";

const logger = createLogger({ service: "ForeverItemLevels" });

// The page waits for this, and works without it: a slow source costs a few
// seconds once, then the retry pause below keeps it off the next views.
const REQUEST_TIMEOUT_MS = 4_000;
const LOOKUP_BUDGET_MS = 8_000;
const CONCURRENCY = 4;

/** How long an item neither source could answer is left alone. In-process and
 *  short: a failure is usually an outage, never a fact worth storing. */
const RETRY_AFTER_MS = 15 * 60 * 1000;
const MAX_FAILED = 10_000;
const failedUntil = new Map<number, number>();

const inFlight = new Map<string, Promise<ForeverItemLevel | null>>();

/** Test seam: production waits the pause out. */
export function clearFailedItemLevels(): void {
  failedUntil.clear();
}

function markFailed(itemId: number): void {
  if (failedUntil.size >= MAX_FAILED) failedUntil.delete(failedUntil.keys().next().value!);
  failedUntil.set(itemId, Date.now() + RETRY_AFTER_MS);
}

const isLevel = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;

/** Wowhead's tooltip JSON carries the level only inside its HTML:
 *  `Item Level <!--ilvl-->63`. */
export function parseWowheadItemLevel(body: unknown): number | null {
  const html = (body as { tooltip?: unknown } | null)?.tooltip;
  if (typeof html !== "string") return null;
  const level = Number(/Item Level\s*(\d+)/i.exec(html.replace(/<[^>]*>/g, ""))?.[1]);
  return isLevel(level) ? level : null;
}

async function fetchJson(url: string, deadline: AbortSignal, headers?: Record<string, string>): Promise<unknown> {
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.any([deadline, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

/** Blizzard first, then Wowhead. Both only in their Forever data: the same item
 *  id has another level in Classic (18406 is 65 here and 74 there). */
async function fetchItemLevel(
  itemId: number,
  region: string,
  token: string | null,
  deadline: AbortSignal
): Promise<ForeverItemLevel | null> {
  if (token) {
    try {
      const item = (await fetchJson(
        `https://${region}.api.blizzard.com/data/wow/item/${itemId}?namespace=static-forever-${region}&locale=en_US`,
        deadline,
        { Authorization: `Bearer ${token}` }
      )) as { level?: unknown };
      if (isLevel(item?.level)) return { itemId, level: item.level, source: "blizzard" };
    } catch {
      // Most Forever items 404 here, so this is the normal path to Wowhead.
    }
  }
  try {
    const level = parseWowheadItemLevel(
      await fetchJson(`https://nether.wowhead.com/forever/tooltip/item/${itemId}`, deadline)
    );
    if (level !== null) return { itemId, level, source: "wowhead" };
  } catch {
    // Counted and logged by the caller.
  }
  return null;
}

/**
 * Item id → item level for as many of the ids as can be found. Equipment
 * carries no level, so each item is looked up once and saved for every
 * character that wears it. Never throws: a missing id is a level we don't know.
 */
export async function resolveForeverItemLevels(itemIds: number[], region: string): Promise<Map<number, number>> {
  const ids = [...new Set(itemIds)];
  const levels = await readForeverItemLevels(ids);

  const now = Date.now();
  const queue = ids.filter((id) => !levels.has(id) && (failedUntil.get(id) ?? 0) <= now);
  if (queue.length === 0) return levels;

  await withSpan("forever.item_levels", { "app.forever.item_level_lookups": queue.length }, async () => {
    const token = await BlizzardService.getToken().catch(() => null);
    const deadline = AbortSignal.timeout(LOOKUP_BUDGET_MS);
    const found: ForeverItemLevel[] = [];
    const missed: number[] = [];

    const worker = async () => {
      for (let id = queue.shift(); id !== undefined && !deadline.aborted; id = queue.shift()) {
        const itemId = id;
        const hit = await dedupeInFlight(inFlight, String(itemId), () =>
          fetchItemLevel(itemId, region, token, deadline)
        );
        if (hit) {
          failedUntil.delete(itemId);
          found.push(hit);
        } else {
          markFailed(itemId);
          missed.push(itemId);
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    for (const f of found) levels.set(f.itemId, f.level);
    if (found.length > 0) await persistForeverItemLevels(found);
    trace.getActiveSpan()?.setAttribute("app.forever.item_level_misses", missed.length);
    if (missed.length > 0) logger.warn("Forever item levels not found (non-fatal)", { region, itemIds: missed });
  });
  return levels;
}
