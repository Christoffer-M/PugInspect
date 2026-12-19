import { describe, expect, it } from "vitest";
import {
  FOREVER_REALM,
  isForever,
  isKnownRealm,
  normalizeRealm,
  realmDisplayName,
  realmSlugsStartingWith,
  resolveRealm,
} from "./helpers.js";
import { REALM_NAMES, REALM_SLUGS } from "../../generated/realmSlugs.js";
import { VALID_REGIONS } from "./regions.js";

/**
 * The backend is the boundary where a realm becomes canonical: whatever a
 * client sends, everything downstream — upstreams, the `characters` row, the
 * sitemap — sees Blizzard's own slug.
 */
describe("resolveRealm", () => {
  it("recovers the slug from the Blizzard-normalized form clients send", () => {
    // normalizeRealm alone turns these into 404s, which is how they ended up
    // in the sitemap as their own rows.
    expect(normalizeRealm("TarrenMill")).toBe("tarrenmill"); // the old behaviour
    expect(resolveRealm("TarrenMill", "eu")).toBe("tarren-mill");
    expect(resolveRealm("TwistingNether", "eu")).toBe("twisting-nether");
    expect(resolveRealm("Area52", "us")).toBe("area-52");
  });

  it("keeps lowercase words a case-boundary guess would swallow", () => {
    // Regression: "DerRatvonDalaran" guessed to "der-ratvon-dalaran", which
    // Blizzard 404s while RaiderIO tolerates it. Seen in production 2026-09-12.
    expect(resolveRealm("DerRatvonDalaran", "eu")).toBe("der-rat-von-dalaran");
    expect(resolveRealm("ChamberofAspects", "eu")).toBe("chamber-of-aspects");
    expect(resolveRealm("KultderVerdammten", "eu")).toBe("kult-der-verdammten");
    expect(resolveRealm("ZirkeldesCenarius", "eu")).toBe("zirkel-des-cenarius");
    expect(resolveRealm("SistersofElune", "us")).toBe("sisters-of-elune");
  });

  it("resolves localized, apostrophe and parenthesized names", () => {
    expect(resolveRealm("РевущийФьорд", "eu")).toBe("howling-fjord");
    expect(resolveRealm("Гордунни", "eu")).toBe("gordunni");
    expect(resolveRealm("MalGanis", "us")).toBe("malganis"); // not "mal-ganis"
    expect(resolveRealm("Aggra (Português)", "eu")).toBe("aggra-português");
  });

  it("accepts every spelling variant clients send, with any region casing", () => {
    for (const variant of ["Der Rat von Dalaran", "DerRatvonDalaran", "der-rat-von-dalaran"])
      expect(resolveRealm(variant, "eu")).toBe("der-rat-von-dalaran");
    expect(resolveRealm("TarrenMill", "EU")).toBe("tarren-mill");
  });

  it("disambiguates a realm name that means different realms per region", () => {
    // Spirestone is a US/TW realm and also the ru_RU name of EU colinas-pardas.
    expect(resolveRealm("Spirestone", "us")).toBe("spirestone");
    expect(resolveRealm("Spirestone", "eu")).toBe("colinas-pardas");
  });

  it("is idempotent, so services re-normalizing downstream is harmless", () => {
    const once = resolveRealm("DerRatvonDalaran", "eu");
    expect(resolveRealm(once, "eu")).toBe(once);
    expect(normalizeRealm(once)).toBe(once);
  });

  it("passes unknown realms through rather than rejecting them", () => {
    // A realm opened since the last deploy still has to work.
    expect(resolveRealm("Brand New Realm", "eu")).toBe("brand-new-realm");
    // The addon's stripped form gets a case-boundary guess.
    expect(resolveRealm("BrandNewRealm", "eu")).toBe("brand-new-realm");
    expect(isKnownRealm("Brand New Realm", "eu")).toBe(false);
    expect(isKnownRealm("TarrenMill", "eu")).toBe(true);
  });

  it("does not leak a realm across regions", () => {
    // Tarren Mill is EU-only; asking US for it must not hand back the EU slug.
    expect(isKnownRealm("TarrenMill", "us")).toBe(false);
  });
});

describe("realmSlugsStartingWith", () => {
  it("matches a half-typed realm in any spelling or locale", () => {
    for (const typed of ["Tarr", "tarren-m", "TarrenM", "Tarren M"])
      expect(realmSlugsStartingWith(typed, "eu")).toContain("tarren-mill");
    expect(realmSlugsStartingWith("Ревущий", "eu")).toContain("howling-fjord");
  });

  it("returns nothing for no match or empty input, and stays in its region", () => {
    expect(realmSlugsStartingWith("zzzqqq", "eu")).toEqual([]);
    expect(realmSlugsStartingWith("--", "eu")).toEqual([]);
    expect(realmSlugsStartingWith("Tarren", "us")).not.toContain("tarren-mill");
  });
});

describe("realmDisplayName", () => {
  it("round-trips through resolveRealm, which the roster page relies on", () => {
    for (const slug of ["aggra-português", "kaelthas", "der-rat-von-dalaran", "howling-fjord"])
      expect(resolveRealm(realmDisplayName(slug, "eu"), "eu")).toBe(slug);
    expect(realmDisplayName("area-52", "US")).toBe("Area 52");
  });

  it("falls back to the slug for a realm the table doesn't know", () => {
    expect(realmDisplayName("brand-new-realm", "eu")).toBe("brand-new-realm");
  });
});

/**
 * WoW: Forever characters are stored under a reserved realm slug. It is only
 * safe while no retail realm can ever produce or match it.
 */
describe("FOREVER_REALM", () => {
  it("is not a retail realm slug or name in any region", () => {
    // If this fails, a retail realm has taken the reserved slug: Forever
    // storage and that realm's characters would share keys. Pick a new
    // reserved slug before running `pnpm season:update` again.
    for (const [region, table] of Object.entries(REALM_SLUGS)) {
      expect(Object.values(table), region).not.toContain(FOREVER_REALM);
      expect(Object.keys(table), region).not.toContain(FOREVER_REALM);
    }
    for (const [region, names] of Object.entries(REALM_NAMES)) {
      expect(Object.keys(names), region).not.toContain(FOREVER_REALM);
    }
  });

  it("is never a known realm, so the sitemap can't publish it", () => {
    for (const region of VALID_REGIONS) {
      expect(isKnownRealm(FOREVER_REALM, region)).toBe(false);
      expect(isKnownRealm("Forever", region)).toBe(false);
    }
  });

  it("resolves to itself in any casing, never through the slug-guess fallback", () => {
    for (const typed of ["forever", "Forever", "FOREVER", " forever "]) {
      expect(resolveRealm(typed, "eu")).toBe(FOREVER_REALM);
      expect(isForever(typed)).toBe(true);
    }
    expect(isForever("tarren-mill")).toBe(false);
    expect(isForever("forever-realm")).toBe(false);
  });

  it("is never offered as a half-typed realm match", () => {
    for (const region of VALID_REGIONS) {
      for (const typed of ["for", "fore", "forever"])
        expect(realmSlugsStartingWith(typed, region)).not.toContain(FOREVER_REALM);
    }
  });
});
