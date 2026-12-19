import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "./index.js";
import { upsertDirectory } from "./characterDirectory.js";
import { getSitemapCharacters, persistBlizzardProfile } from "./persistence.js";
import { FOREVER_REALM, isKnownRealm } from "../schema/utils/helpers.js";
import type { BlizzardCharacterProfile } from "../schema/services/blizzard/model/CharacterProfile.js";

vi.mock("./index.js", () => ({ getDb: vi.fn() }));
vi.mock("./characterDirectory.js", () => ({ upsertDirectory: vi.fn().mockResolvedValue(undefined) }));
// Real isKnownRealm by default; one test overrides it to prove the explicit
// Forever filter stands on its own.
vi.mock("../schema/utils/helpers.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../schema/utils/helpers.js")>();
  return { ...actual, isKnownRealm: vi.fn(actual.isKnownRealm) };
});

/**
 * A drizzle stand-in: every builder method chains, and awaiting the chain at
 * any point resolves to `result`. Enough for the insert/select shapes the
 * persistence functions build, without a database.
 */
function chain(result: unknown): unknown {
  const target = {
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return new Proxy(target, {
    get: (t, prop) => (prop === "then" ? t.then : () => chain(result)),
  });
}

function mockDb(rows: unknown[]) {
  vi.mocked(getDb).mockReturnValue({
    insert: () => chain(rows),
    select: () => chain(rows),
  } as unknown as ReturnType<typeof getDb>);
}

const profile = {
  character_class: { name: "Warrior" },
  race: { name: "Human" },
  active_spec: { id: 71, name: "Arms" },
  equipped_item_level: 60,
} as unknown as BlizzardCharacterProfile;

beforeEach(async () => {
  vi.clearAllMocks();
  const actual = await vi.importActual<typeof import("../schema/utils/helpers.js")>("../schema/utils/helpers.js");
  vi.mocked(isKnownRealm).mockImplementation(actual.isKnownRealm);
});

describe("persistBlizzardProfile", () => {
  it("adds a retail character to the directory", async () => {
    mockDb([{ id: "char-1" }]);
    await persistBlizzardProfile({ region: "eu", realm: "kazzak", name: "pugsley" }, profile, 1_700_000_000);
    expect(upsertDirectory).toHaveBeenCalledWith([
      expect.objectContaining({ region: "eu", realm: "kazzak", name: "pugsley", specId: 71 }),
    ]);
  });

  it("never writes a WoW: Forever character to the directory, which feeds retail autocomplete", async () => {
    mockDb([{ id: "char-2" }]);
    const id = await persistBlizzardProfile(
      { region: "eu", realm: FOREVER_REALM, name: "rhenna-thornvale" },
      profile,
      1_700_000_000
    );
    // The profile itself is still cached under the reserved key.
    expect(id).toBe("char-2");
    expect(upsertDirectory).not.toHaveBeenCalled();
  });
});

describe("getSitemapCharacters", () => {
  it("drops WoW: Forever rows, alongside realms Blizzard doesn't publish", async () => {
    const updatedAt = new Date("2026-12-01T00:00:00Z");
    mockDb([
      { region: "eu", realm: "kazzak", name: "pugsley", updatedAt },
      { region: "eu", realm: FOREVER_REALM, name: "rhenna-thornvale", updatedAt },
      { region: "us", realm: FOREVER_REALM, name: "dogboy-barkley", updatedAt },
      { region: "eu", realm: "brand-new-realm", name: "legacy", updatedAt },
    ]);
    const rows = await getSitemapCharacters(100);
    expect(rows.map((r) => `${r.region}/${r.realm}/${r.name}`)).toEqual(["eu/kazzak/pugsley"]);
  });

  it("drops Forever rows even if isKnownRealm were ever to accept the reserved slug", async () => {
    vi.mocked(isKnownRealm).mockReturnValue(true);
    const updatedAt = new Date("2026-12-01T00:00:00Z");
    mockDb([
      { region: "eu", realm: "kazzak", name: "pugsley", updatedAt },
      { region: "eu", realm: FOREVER_REALM, name: "rhenna-thornvale", updatedAt },
    ]);
    const rows = await getSitemapCharacters(100);
    expect(rows.map((r) => r.realm)).toEqual(["kazzak"]);
  });
});
