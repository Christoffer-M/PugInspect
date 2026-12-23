import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearFailedItemLevels, parseWowheadItemLevel, resolveForeverItemLevels } from "./itemLevels.js";
import { persistForeverItemLevels, readForeverItemLevels } from "../../../db/forever.js";
import { BlizzardService } from "../blizzard/blizzard.services.js";

vi.mock("../../../db/forever.js", () => ({
  readForeverItemLevels: vi.fn(),
  persistForeverItemLevels: vi.fn().mockResolvedValue(undefined),
}));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const tooltip = (level: number) => ({
  name: "Item",
  tooltip: `<table><tr><td><b class="q4">Item</b><br /><span class="q">Item Level <!--ilvl-->${level}</span></td></tr></table>`,
});

/** Blizzard and Wowhead answering from two id → level tables; the rest 404. */
function sources(blizzard: Record<number, number>, wowhead: Record<number, number>) {
  const fn = vi.fn(async (input: string | URL) => {
    const url = new URL(String(input));
    const id = Number(url.pathname.split("/").pop());
    if (url.hostname === "nether.wowhead.com") return wowhead[id] ? json(tooltip(wowhead[id])) : json({}, 404);
    return blizzard[id] ? json({ id, level: blizzard[id] }) : json({}, 404);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
const urls = (fn: ReturnType<typeof sources>) => fn.mock.calls.map(([u]) => String(u));

beforeEach(() => {
  vi.clearAllMocks();
  clearFailedItemLevels();
  vi.spyOn(BlizzardService, "getToken").mockResolvedValue("t");
  vi.mocked(readForeverItemLevels).mockImplementation(async () => new Map());
});

describe("parseWowheadItemLevel", () => {
  it("reads the number through the tooltip's markup", () => {
    expect(parseWowheadItemLevel(tooltip(63))).toBe(63);
    expect(parseWowheadItemLevel({ tooltip: "Item Level 70<br>Binds when picked up" })).toBe(70);
  });

  it("is null for a tooltip without one", () => {
    expect(parseWowheadItemLevel({ tooltip: "<b>Fine Cloth Shirt</b>" })).toBeNull();
    expect(parseWowheadItemLevel({ error: "not found" })).toBeNull();
    expect(parseWowheadItemLevel(null)).toBeNull();
  });
});

describe("resolveForeverItemLevels", () => {
  it("asks Blizzard first, then Wowhead, only in their Forever data, and saves both", async () => {
    const fetchMock = sources({ 1: 63 }, { 1: 99, 2: 65 });

    const levels = await resolveForeverItemLevels([1, 2], "eu");

    expect([...levels].sort()).toEqual([[1, 63], [2, 65]]);
    expect(urls(fetchMock).filter((u) => u.includes("wowhead"))).toEqual([
      "https://nether.wowhead.com/forever/tooltip/item/2",
    ]);
    for (const u of urls(fetchMock).filter((x) => x.includes("blizzard.com"))) {
      expect(new URL(u).searchParams.get("namespace")).toBe("static-forever-eu");
    }
    expect(vi.mocked(persistForeverItemLevels).mock.calls[0]![0]).toEqual(
      expect.arrayContaining([
        { itemId: 1, level: 63, source: "blizzard" },
        { itemId: 2, level: 65, source: "wowhead" },
      ])
    );
  });

  it("asks nobody about saved items", async () => {
    const fetchMock = sources({}, {});
    vi.mocked(readForeverItemLevels).mockResolvedValue(new Map([[1, 63]]));

    await expect(resolveForeverItemLevels([1, 1], "eu")).resolves.toEqual(new Map([[1, 63]]));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(persistForeverItemLevels).not.toHaveBeenCalled();
  });

  it("leaves an unknown item out, doesn't save it, and doesn't ask again on the next view", async () => {
    const fetchMock = sources({}, { 1: 60 });

    await expect(resolveForeverItemLevels([1, 2], "eu")).resolves.toEqual(new Map([[1, 60]]));
    expect(vi.mocked(persistForeverItemLevels).mock.calls[0]![0].map((r) => r.itemId)).toEqual([1]);

    fetchMock.mockClear();
    await resolveForeverItemLevels([2], "eu");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retries a failed item once the pause is over", async () => {
    sources({}, {});
    await resolveForeverItemLevels([1], "eu");
    vi.useFakeTimers({ now: Date.now() + 16 * 60 * 1000, toFake: ["Date"] });
    try {
      sources({}, { 1: 60 });
      await expect(resolveForeverItemLevels([1], "eu")).resolves.toEqual(new Map([[1, 60]]));
    } finally {
      vi.useRealTimers();
    }
  });

  it("still works from Wowhead when there is no Blizzard token", async () => {
    vi.spyOn(BlizzardService, "getToken").mockRejectedValue(new Error("oauth down"));
    const fetchMock = sources({ 1: 63 }, { 1: 63 });

    await expect(resolveForeverItemLevels([1], "eu")).resolves.toEqual(new Map([[1, 63]]));
    expect(urls(fetchMock)).toHaveLength(1);
  });

  it("never throws, even with both sources down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("boom")));
    await expect(resolveForeverItemLevels([1, 2, 3, 4, 5, 6], "eu")).resolves.toEqual(new Map());
  });

  it("asks once for an item two characters need at the same time", async () => {
    const fetchMock = sources({}, { 1: 60 });
    await Promise.all([resolveForeverItemLevels([1], "eu"), resolveForeverItemLevels([1], "eu")]);
    expect(urls(fetchMock).filter((u) => u.includes("wowhead"))).toHaveLength(1);
  });
});
