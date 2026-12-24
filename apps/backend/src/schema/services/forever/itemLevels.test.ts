import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseCsv, parseItemLevels, refreshForeverItemLevels, startForeverItemLevelRefresh } from "./itemLevels.js";
import { foreverItemLevelsUpdatedAt, persistForeverItemLevels } from "../../../db/forever.js";

vi.mock("../../../db/forever.js", () => ({
  foreverItemLevelsUpdatedAt: vi.fn(),
  persistForeverItemLevels: vi.fn(),
}));

const table = (count: number) =>
  ["ID,Display_lang,ItemLevel", ...Array.from({ length: count }, (_, i) => `${i + 1},Item ${i + 1},60`)].join("\n");

function download(body: string, status = 200) {
  const fn = vi.fn(async (_url: string) => new Response(body, { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(foreverItemLevelsUpdatedAt).mockResolvedValue(null);
  vi.mocked(persistForeverItemLevels).mockResolvedValue(undefined);
});

describe("parseCsv", () => {
  it("keeps commas, quotes and line breaks inside quoted fields", () => {
    expect([...parseCsv('a,"b, ""c""\r\nd",e\r\n1,,3')]).toEqual([
      ["a", 'b, "c"\r\nd', "e"],
      ["1", "", "3"],
    ]);
  });
});

describe("parseItemLevels", () => {
  it("finds the columns by name and skips items without a level", () => {
    const csv = 'ID,Description_lang,ItemLevel\n18406,"Gift, from\nOnyxia",65\n859,,0\n18348,,70\n';
    expect(parseItemLevels(csv)).toEqual([
      { itemId: 18406, level: 65 },
      { itemId: 18348, level: 70 },
    ]);
  });

  it("rejects anything that isn't the item table", () => {
    expect(() => parseItemLevels("<html>Down for maintenance</html>")).toThrow(/no ID or ItemLevel/);
    expect(() => parseItemLevels("")).toThrow(/no ID or ItemLevel/);
  });
});

describe("refreshForeverItemLevels", () => {
  it("loads the Forever table with hotfixes", async () => {
    const fetchMock = download(table(10_000));
    await refreshForeverItemLevels();

    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.searchParams.get("product")).toBe("wowf");
    expect(url.searchParams.get("useHotfixes")).toBe("1");
    expect(vi.mocked(persistForeverItemLevels).mock.calls[0]![0]).toHaveLength(10_000);
  });

  it("downloads once a day, across restarts", async () => {
    const fetchMock = download(table(10_000));
    vi.mocked(foreverItemLevelsUpdatedAt).mockResolvedValue(new Date(Date.now() - 60 * 60 * 1000));
    await refreshForeverItemLevels();
    expect(fetchMock).not.toHaveBeenCalled();

    vi.mocked(foreverItemLevelsUpdatedAt).mockResolvedValue(new Date(Date.now() - 24 * 60 * 60 * 1000));
    await refreshForeverItemLevels();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an error page", "nope", 503],
    ["a table cut short", table(50), 200],
    ["something else", "<html></html>", 200],
  ])("keeps the saved levels on %s", async (_, body, status) => {
    download(body, status);
    await expect(refreshForeverItemLevels()).resolves.toBe(false);
    expect(persistForeverItemLevels).not.toHaveBeenCalled();
  });

  it("doesn't throw when the database is down", async () => {
    vi.mocked(foreverItemLevelsUpdatedAt).mockRejectedValue(new Error("connection refused"));
    await expect(refreshForeverItemLevels()).resolves.toBe(false);
  });
});

describe("startForeverItemLevelRefresh", () => {
  it("retries after 1, 5 and 15 minutes, then hourly, and recovers", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = download("nope", 503);
      startForeverItemLevelRefresh();
      await vi.advanceTimersByTimeAsync(0);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const minutes = [1, 5, 15, 60, 60];
      for (const [i, m] of minutes.entries()) {
        await vi.advanceTimersByTimeAsync(m * 60_000 - 1);
        expect(fetchMock).toHaveBeenCalledTimes(i + 1);
        await vi.advanceTimersByTimeAsync(1);
        expect(fetchMock).toHaveBeenCalledTimes(i + 2);
      }

      download(table(10_000));
      await vi.advanceTimersByTimeAsync(60 * 60_000);
      expect(persistForeverItemLevels).toHaveBeenCalledTimes(1);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });
});
