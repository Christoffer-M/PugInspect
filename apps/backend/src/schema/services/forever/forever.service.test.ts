import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ForeverService, foreverSlug } from "./forever.service.js";
import { persistForeverSnapshots, readForeverItemLevels, readForeverSnapshots, type ForeverSnapshotRow } from "../../../db/forever.js";
import { clearMissingCharacters } from "../../utils/missingCharacters.js";

vi.mock("../../../db/forever.js", () => ({
  readForeverItemLevels: vi.fn(),
  readForeverSnapshots: vi.fn(),
  persistForeverSnapshots: vi.fn().mockResolvedValue(undefined),
}));

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));

const SAMPLES: Record<string, string> = {
  "/equipment": "equipment.json",
  "/character-media": "character-media.json",
  "/statistics": "statistics.json",
  "/achievements/statistics": "achievements-statistics.json",
  "/achievements": "achievements.json",
  "/specializations": "specializations.json",
  "/professions": "professions.json",
  "/quests/completed": "quests-completed.json",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A Blizzard that answers every Forever endpoint from the samples.
 *  `override` can replace any one response by path suffix. */
function blizzard(override: (path: string) => Response | undefined = () => undefined) {
  const fn = vi.fn(async (input: string | URL) => {
    const url = new URL(String(input));
    if (url.hostname === "oauth.battle.net") return json({ access_token: "t", expires_in: 3600 });
    if (url.pathname.startsWith("/data/wow/media/item/")) {
      return json({ assets: [{ key: "icon", value: `https://render.worldofwarcraft.com/forever-eu/icons/56/${url.pathname.split("/").pop()}.jpg` }] });
    }
    const suffix = url.pathname.replace(/^\/profile\/wow\/character\/[^/]+/, "");
    const custom = override(suffix);
    if (custom) return custom;
    if (suffix === "") return json(fixture("character-profile.json"));
    const sample = SAMPLES[suffix];
    return sample ? json(fixture(sample)) : json(fixture("error-404.json"), 404);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

// The service dedupes in-flight lookups by region:name, so every test uses its own name.
let n = 0;
const nextName = () => `garretz${n++}-garretz`;

const row = (kind: ForeverSnapshotRow["kind"], data: unknown, expired = false): ForeverSnapshotRow => ({
  kind,
  data,
  fetchedAt: 1_797_000_000,
  expired,
});

beforeEach(() => {
  vi.clearAllMocks();
  clearMissingCharacters();
  vi.mocked(readForeverSnapshots).mockResolvedValue([]);
  vi.mocked(readForeverItemLevels).mockImplementation(async () => new Map([[16731, 62]]));
});

describe("foreverSlug", () => {
  it("accepts 'First Surname' and 'first-surname' in any case", () => {
    expect(foreverSlug("Rhenna Thornvale")).toBe("rhenna-thornvale");
    expect(foreverSlug(" RHENNA   thornvale ")).toBe("rhenna-thornvale");
    expect(foreverSlug("rhenna-thornvale")).toBe("rhenna-thornvale");
    expect(foreverSlug("Warchíef Grom")).toBe("warchíef-grom");
  });

  it("rejects a name without a surname", () => {
    expect(foreverSlug("Rhenna")).toBeNull();
    expect(foreverSlug("  ")).toBeNull();
  });
});

describe("ForeverService.getCharacter", () => {
  it("fetches every endpoint realmless, in the Forever namespaces, and persists them", async () => {
    const fetchMock = blizzard();
    const name = nextName();

    const found = await ForeverService.getCharacter("EU", name.replace("-", " "));

    expect(found?.slug).toBe(name);
    const urls = fetchMock.mock.calls.map(([u]) => new URL(String(u)));
    const profileCalls = urls.filter((u) => u.pathname.startsWith("/profile/"));
    expect(profileCalls).toHaveLength(9);
    for (const u of profileCalls) {
      expect(u.pathname.startsWith(`/profile/wow/character/${name}`)).toBe(true);
      expect(u.searchParams.get("namespace")).toBe("profile-forever-eu");
    }
    // Item icons come from the Forever static namespace, not retail's.
    const iconCalls = urls.filter((u) => u.pathname.startsWith("/data/wow/media/item/"));
    expect(iconCalls.length).toBeGreaterThan(0);
    for (const u of iconCalls) expect(u.searchParams.get("namespace")).toBe("static-forever-eu");

    expect(found?.bundle.equipment?.equipped_items[0]?.iconUrl).toMatch(/forever-eu\/icons/);
    expect(found?.bundle.quests?.quests?.length).toBeGreaterThan(0);

    const [key, , snapshots] = vi.mocked(persistForeverSnapshots).mock.calls[0]!;
    expect(key).toEqual({ region: "eu", name });
    expect(snapshots.map((s) => s.kind).sort()).toEqual(
      ["achievement_statistics", "achievements", "equipment", "media", "professions", "profile", "quests", "specializations", "statistics"]
    );
  });

  it("serves a fresh cached profile without calling Blizzard", async () => {
    const fetchMock = blizzard();
    vi.mocked(readForeverSnapshots).mockResolvedValue([
      row("profile", fixture("character-profile.json")),
      row("equipment", fixture("equipment.json"), true),
    ]);

    const found = await ForeverService.getCharacter("eu", nextName());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(found?.bundle.equipment).toBeDefined();
    expect(found?.bundle.fetchedAt).toBe(1_797_000_000);
  });

  it("adds item levels to fetched and cached characters alike, without shirt or tabard", async () => {
    blizzard();
    const fetched = await ForeverService.getCharacter("EU", nextName());
    vi.mocked(readForeverSnapshots).mockResolvedValue([
      row("profile", fixture("character-profile.json")),
      row("equipment", fixture("equipment.json")),
    ]);
    const cached = await ForeverService.getCharacter("EU", nextName());

    for (const found of [fetched, cached]) expect(found?.bundle.itemLevels?.get(16731)).toBe(62);
    const calls = vi.mocked(readForeverItemLevels).mock.calls;
    expect(calls).toHaveLength(2);
    for (const [ids] of calls) expect(ids.sort()).toEqual([13967, 16731, 275737, 278920, 280022]);
  });

  it("prefers a level Blizzard sends on the item itself", async () => {
    const equipment = fixture("equipment.json") as { equipped_items: { item: { id: number }; level?: { value: number } }[] };
    equipment.equipped_items.find((it) => it.item.id === 16731)!.level = { value: 64 };
    blizzard((path) => (path === "/equipment" ? json(equipment) : undefined));

    const found = await ForeverService.getCharacter("eu", nextName());

    expect(found?.bundle.itemLevels?.get(16731)).toBe(64);
  });

  it("returns null for a 404 and remembers it, even with an old snapshot on file", async () => {
    // A player who turned off "Community Sites and Apps" must disappear, not
    // live on from our cache.
    const fetchMock = blizzard((path) => (path === "" ? json(fixture("error-404.json"), 404) : undefined));
    vi.mocked(readForeverSnapshots).mockResolvedValue([row("profile", fixture("character-profile.json"), true)]);
    const name = nextName();

    await expect(ForeverService.getCharacter("eu", name)).resolves.toBeNull();
    const calls = fetchMock.mock.calls.length;
    await expect(ForeverService.getCharacter("eu", name)).resolves.toBeNull();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("keeps the last good snapshot of an endpoint that failed this time", async () => {
    blizzard((path) => (path === "/character-media" ? json(fixture("error-404.json"), 404) : undefined));
    const media = fixture("character-media.json");
    vi.mocked(readForeverSnapshots)
      .mockResolvedValueOnce([]) // the cache check
      .mockResolvedValueOnce([row("profile", {}, true), row("media", media, true)]);

    const found = await ForeverService.getCharacter("eu", nextName());

    expect(found?.bundle.media).toEqual(media);
    expect(found?.bundle.profile.surname).toBe("Garretz");
  });

  it("serves the whole stale bundle when Blizzard is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("The operation was aborted due to timeout")));
    const stale = [row("profile", fixture("character-profile.json"), true)];
    vi.mocked(readForeverSnapshots).mockResolvedValue(stale);

    const found = await ForeverService.getCharacter("eu", nextName());

    expect(found?.bundle.profile.name).toBe("Garretz");
  });

  it("throws when Blizzard is down and nothing is cached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("boom")));
    await expect(ForeverService.getCharacter("eu", nextName())).rejects.toThrow(
      "Failed to fetch Forever character from Blizzard"
    );
  });

  it("rejects an unknown region and a name without a surname before any lookup", async () => {
    await expect(ForeverService.getCharacter("oce", "a-b")).rejects.toThrow("Invalid region");
    await expect(ForeverService.getCharacter("eu", "Garretz")).rejects.toThrow("first name and surname");
    expect(readForeverSnapshots).not.toHaveBeenCalled();
  });
});
