import { foreverItemLevelsUpdatedAt, persistForeverItemLevels, type ForeverItemLevel } from "../../../db/forever.js";
import { createLogger } from "../../utils/logger.js";
import { withSpan } from "../../utils/spans.js";

const logger = createLogger({ service: "ForeverItemLevels" });

/**
 * The client's item table for the newest Forever build (`wowf`), from wago.tools,
 * whose llms.txt asks automated clients to use exactly these CSV downloads and
 * to reuse a copy rather than fetch it again. `useHotfixes` is not optional:
 * without it most raid and dungeon gear is missing (3 of 17 items on our test
 * character), because Blizzard ships those items as server hotfixes.
 */
const ITEM_TABLE_URL = "https://wago.tools/db2/ItemSparse/csv?product=wowf&useHotfixes=1";
const DOWNLOAD_TIMEOUT_MS = 60_000;

/** The real table has about 26,000 items. Far fewer means a broken export. */
const MIN_ITEMS = 10_000;

// Hotfixes land between builds, so daily rather than per build. The hourly
// check is a no-op while the table is fresh, and so is a restart.
const REFRESH_AFTER_MS = 23 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;
/** After a failure: 1, 5, 15 minutes, then hourly. The first deploy has no
 *  saved levels to fall back on, so it can't wait an hour for its first retry. */
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000];

/** Rows of an RFC 4180 CSV. Item descriptions hold commas, quotes and line
 *  breaks, so splitting on either would shift the columns. */
export function* parseCsv(text: string): Generator<string[]> {
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      yield row;
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    yield row;
  }
}

/** Item id and level from the ItemSparse export; throws if it isn't one. */
export function parseItemLevels(csv: string): ForeverItemLevel[] {
  const rows = parseCsv(csv);
  const header = (rows.next().value as string[] | undefined) ?? [];
  const idColumn = header.indexOf("ID");
  const levelColumn = header.indexOf("ItemLevel");
  if (idColumn < 0 || levelColumn < 0) throw new Error("Item table has no ID or ItemLevel column");

  const levels = new Map<number, number>();
  for (const row of rows) {
    const itemId = Number(row[idColumn]);
    const level = Number(row[levelColumn]);
    if (Number.isInteger(itemId) && itemId > 0 && Number.isInteger(level) && level > 0) levels.set(itemId, level);
  }
  return [...levels].map(([itemId, level]) => ({ itemId, level }));
}

/** Downloads the table unless ours is fresh. False when that failed. Never
 *  throws, and never deletes: the page keeps using the levels it has. */
export async function refreshForeverItemLevels(): Promise<boolean> {
  try {
    const updatedAt = await foreverItemLevelsUpdatedAt();
    if (updatedAt && Date.now() - updatedAt.getTime() < REFRESH_AFTER_MS) return true;

    await withSpan("forever.item_levels", {}, async () => {
      const res = await fetch(ITEM_TABLE_URL, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`Item table download failed: ${res.status}`);
      const items = parseItemLevels(await res.text());
      if (items.length < MIN_ITEMS) throw new Error(`Item table has only ${items.length} items`);
      await persistForeverItemLevels(items);
      logger.info("Forever item levels refreshed", { items: items.length });
    });
    return true;
  } catch (error) {
    logger.error("Forever item level refresh failed, keeping the saved levels", { error: String(error) });
    return false;
  }
}

export function startForeverItemLevelRefresh(): void {
  let failures = 0;
  const run = async () => {
    failures = (await refreshForeverItemLevels()) ? 0 : failures + 1;
    const delay = failures === 0 ? CHECK_INTERVAL_MS : (RETRY_DELAYS_MS[failures - 1] ?? CHECK_INTERVAL_MS);
    setTimeout(() => void run(), delay).unref();
  };
  void run();
}
