import { REALM_NAMES, REALM_SLUGS } from "../../generated/realmSlugs.js";
import { Difficulty, InputMaybe, Metric } from "@repo/graphql-types";

const VALID_METRICS = new Set<Metric>(["dps", "hps", "points_and_damage", "points_and_healing"]);

/** Returns the metric only if it is a currently valid Metric enum value, otherwise null. */
export function sanitizeMetric(value: unknown): Metric | null {
  return typeof value === "string" && VALID_METRICS.has(value as Metric)
    ? (value as Metric)
    : null;
}

/** Canonical WoW realm slug: lowercase, apostrophes/parens removed, spaces → dashes, dashes collapsed.
 * Diacritics are preserved — "Aggra (Português)" → "aggra-português", the slug form Blizzard,
 * RaiderIO, and WarcraftLogs all accept (RaiderIO rejects the ASCII-folded "aggra-portugues"). */
export function normalizeRealm(realm: string): string {
  return realm
    .trim()
    .toLowerCase()
    .replace(/[''`()]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Lookup key for REALM_SLUGS: lowercased, every separator stripped, so
 * "Der Rat von Dalaran", "DerRatvonDalaran" and "der-rat-von-dalaran" all land
 * on one entry. Mirrors squashRealm in packages/ui/src/realmKey.ts, which the
 * generator builds the keys with — the two must agree or every lookup misses. */
function squashRealm(realm: string): string {
  return realm.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Reserved realm slug that WoW: Forever characters are stored under.
 *
 * Forever characters are realmless (`firstname-surname`, unique per region),
 * but every key in storage — the `characters` unique index, the directory,
 * roster JSON, cache keys — is `(region, realm, name)`. Storing them under one
 * reserved slug keeps that key without a migration. The slug must never be
 * treated as a retail realm: it is not in REALM_SLUGS (realm.test.ts fails if
 * a retail realm by that name ever appears), so isKnownRealm is false for it,
 * and every surface that lists characters (directory/autocomplete, sitemap)
 * skips it explicitly via isForever. See docs/FOREVER_SUPPORT.md.
 */
export const FOREVER_REALM = "forever";

/** Whether a realm is the reserved WoW: Forever slug, in any casing a client sends. */
export function isForever(realm: string): boolean {
  return realm.trim().toLowerCase() === FOREVER_REALM;
}

/**
 * Resolve any realm a client sends to Blizzard's own slug.
 *
 * normalizeRealm below only reformats punctuation, so it turns the
 * Blizzard-normalized form clients sometimes send ("TarrenMill") into
 * "tarrenmill" — which every upstream 404s. RaiderIO is lenient enough to
 * answer some of them anyway, and that answer is what persists the bad realm
 * as its own `characters` row and publishes it to the sitemap. So resolve
 * here, at the boundary, and let everything downstream assume a real slug.
 *
 * Unknown realms fall through to a guess rather than being rejected: the table
 * is only as fresh as the last deploy, and a realm opened since then is exactly
 * when a real user is looking up a real character. The guess re-inserts dashes
 * at case/digit boundaries, which is right whenever every word is capitalized
 * ("BrandNewRealm") and wrong otherwise ("DerRatvonDalaran" → "der-ratvon-dalaran")
 * — run `pnpm season:update` if you see one. isKnownRealm marks these as
 * unvouched-for so the sitemap can decline to publish them.
 */
export function resolveRealm(realm: string, region: string): string {
  // The reserved slug passes through as-is: never let the table lookup or
  // the case-boundary guess turn it into something else.
  if (isForever(realm)) return FOREVER_REALM;
  return (
    REALM_SLUGS[region.toLowerCase()]?.[squashRealm(realm)] ??
    normalizeRealm(realm.replace(/(\p{Ll})(\p{Lu})/gu, "$1-$2").replace(/(\p{L})(\d)/gu, "$1-$2"))
  );
}

/** Whether a realm resolves to a slug Blizzard actually publishes. Always
 * false for FOREVER_REALM, which is not a retail realm. */
export function isKnownRealm(realm: string, region: string): boolean {
  return REALM_SLUGS[region.toLowerCase()]?.[squashRealm(realm)] !== undefined;
}

/** Every realm slug whose name, in any locale, starts with what's been typed so
 * far ("Tarr", "TarrenM", "tarren-m") — for autocomplete on a half-typed realm. */
export function realmSlugsStartingWith(prefix: string, region: string): string[] {
  const key = squashRealm(prefix);
  if (!key) return [];
  const slugs = new Set<string>();
  for (const [name, slug] of Object.entries(REALM_SLUGS[region.toLowerCase()] ?? {})) {
    if (name.startsWith(key)) slugs.add(slug);
  }
  return [...slugs];
}

/** A realm's display name ("Tarren Mill") from its slug, falling back to the slug. */
export function realmDisplayName(slug: string, region: string): string {
  return REALM_NAMES[region.toLowerCase()]?.[slug] ?? slug;
}

/** Canonical character name: lowercase, trimmed. */
export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/** Coalesce concurrent identical upstream fetches: callers with the same key
 *  share one promise (same pattern as WCL's profileFetchInFlight). Joining is
 *  always safe — an in-flight entry is a real upstream fetch, never a cache hit. */
export function dedupeInFlight<T>(
  map: Map<string, Promise<T>>,
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  const existing = map.get(key);
  if (existing) return existing;
  const promise = fn().finally(() => map.delete(key));
  map.set(key, promise);
  return promise;
}

export const mapDifficultyIdToName = (
  difficulty?: number | InputMaybe<number>
): Difficulty | null => {
  switch (difficulty) {
    case 1:
      return "LFR";
    case 3:
      return "Normal";
    case 4:
      return "Heroic";
    case 5:
      return "Mythic";
    default:
      return null;
  }
};

export function mapEncounter(
  encounter: { id?: number; name?: string } | undefined
): { id: number; name: string } | null {
  return encounter &&
    typeof encounter.id === "number" &&
    typeof encounter.name === "string"
    ? { id: encounter.id, name: encounter.name }
    : null;
}

export function toFixedNumber(
  value: number | undefined,
  digits = 2
): number | null {
  return typeof value === "number" ? parseFloat(value.toFixed(digits)) : null;
}
