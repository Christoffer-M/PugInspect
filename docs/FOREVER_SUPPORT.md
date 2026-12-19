# Supporting WoW: Forever — design stab

Status: proposal, nothing implemented. Written 2026-12-02, revised 2026-12-19
after a review against the code and post-launch community API reports.
Screens: [PugInspect Forever canvas](https://claude.ai/artifact/Bte2ptArjxeLhLtPgyGYZd)
(private; names, items and numbers on it are placeholder).

## What Forever is, for our purposes

Blizzard's third game version (BlizzCon 2026, launched 2026-11-04). "Classic+":
level cap 60, new race/zones/dungeons/raids, included with a sub.

What that means for an applicant-vetting tool:

| PugInspect feature | Forever |
| --- | --- |
| Profile, gear, item level | yes (Blizzard profile API) |
| Raid progression | probably — `encounters` is reported working; `/encounters/raids` itself unconfirmed, and a different raid set |
| Mythic+ rating / best runs / leaderboard crawl | not a feature of the game as far as we know — but the `mythic-keystone-profile` endpoint is reported to answer; see what it returns |
| Raider.IO recent runs + score colour | no |
| WarcraftLogs parses | **unverified** — WCL may or may not have a Forever partition |
| Enchants / sockets / tier sets | different rules at level 60 |
| Character directory, autocomplete, sitemap | **must be kept out** — see "Keeping Forever out of retail surfaces" |

The two numbers the whole retail product leads with — M+ score and parse
percentile — are gone. So this is not a port of the character page with fields
blanked out; it is a different page answering a different question.

## Step 0 — what the community has already found, and what is left

None of this is in Blizzard's published docs. Two Blizzard API forum threads
([what works so far](https://us.forums.blizzard.com/en/blizzard/t/wow-forever-api-what-works-so-far-plus-a-ts-client/60334),
2026-11-05/06, and
[profile returns 404](https://us.forums.blizzard.com/en/blizzard/t/wow-forever-api-character-profile-returns-http-404/60709),
2026-11-20/23) report:

**Namespaces and paths**

- namespaces are `profile-forever-{region}`, `static-forever-{region}`,
  `dynamic-forever-{region}` (static can be pinned to a build, e.g.
  `static-1.60.1_70399-forever-{region}`); US, EU, KR, TW
- **characters are realmless**: `/profile/wow/character/{name}-{surname}`,
  lowercase slug, unique per region
- **realms are replaced by rulesets** — the realm index 404s;
  `/data/wow/ruleset/index` lists PvP / Normal / Roleplay / Roleplay PvP
  (EU, US) or PvP / Normal (KR, TW). The profile body carries `surname` and
  `ruleset` instead of `realm`, and has no `active_spec` or `active_title`
- guilds are realmless too: `/data/wow/guild/{slug}`, with `/roster`

**Character endpoints reported working:** profile, equipment, character-media,
achievements, appearance, collections, encounters, mythic-keystone,
professions, pvp summary, quests, reputations, specializations, statistics,
titles. Reported 404: hunter-pets.

That covers most of what the readiness page needs — gear, professions, build
(specializations), stats for caps, and quests for attunement. The doc's
earlier worry that "the parts that make it good are exactly the parts nobody
has confirmed" is mostly answered.

**Still to verify with our own client credentials**, before writing code:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" "https://eu.api.blizzard.com/profile/wow/character/<name>-<surname>?namespace=profile-forever-eu&locale=en_US"
```

- `/encounters/raids` specifically, and the shape of its response
- whether `/statistics` exposes hit (melee / ranged / spell) and defence, or
  whether caps have to be summed from item stats
- which quest IDs mark each raid's attunement, and that `/quests/completed`
  returns them
- what `/mythic-keystone-profile` returns (empty shell, or a real feature)
- what `/specializations` looks like for Classic-style talent trees (point
  totals per tree is all phase 1 needs)
- the armory URL shape used for the "full tree" link (below)

**Availability gotchas the product has to handle**

- A character 404s until it is **level 10 and has logged out** once.
- A character also 404s if the player has turned off Battle.net *Privacy →
  Game Data & Profile → Community Sites and Apps* — while still visible in the
  in-game armory and guild roster. Our "not found" message must say both
  things, not just "check the spelling".
- `character-media` can stay 404 for **hours** (reports of overnight to ~12h)
  after the character first appears. The avatar needs a fallback (the canvas
  already draws a class-coloured initial).
- Many item IDs 404 from `/data/wow/item/{id}` in `static-forever`. Item icon
  lookup (`blizzard.services.ts` `resolveItemIcons`) will miss often; the gear
  row must look right with no icon.

## The product: a readiness check, not a scoreboard

At sixty there is no rating to sort by, and item level barely spreads. What a
Forever raid lead screens for is preparation, and that is a checklist:

- every slot filled, and **enchanted** (a bare cloak or weapon is the tell)
- **caps** met — hit, spell hit, defence for tanks
- a **build** that isn't off-meta or missing talent points
- **professions** capped, where they matter
- **attunement** done, and what they've already killed

So the character page leads with a verdict ("3 gaps") and a short row of check
tiles — only the checks that can actually fail, which is enchants, caps and
attunement. "16/16 slots filled" and "2/2 professions" are not checks; the gear
grid and the professions box already say so, and a tile that is green for
everyone is noise. Then gear with enchant state per slot, then build /
professions / raids.

**Which raid the checks are measured against.** Caps and attunement only mean
something against a target raid ("Checked against Riverglades" on the
canvas). Phase 1: the current Forever raid from season config, no picker. A
picker is a later addition if raid leads ask for it.

**Enchant check, phase 1 scope:** enchanted or not, per enchantable slot.
Judging *which* enchant is right for the class (the canvas flags +Strength
bracers on a hunter) needs a per-class enchant table — that is phase 2, and
the canvas should not show it until then.

**Rankings are not on the phase 1 page.** A panel that is empty for every
character is the same noise as an always-green tile. When WarcraftLogs opens
a Forever partition, add the panel then, reusing `ParsePill` and
`getParseColor` with the retail colour scale. The canvas draws the populated
version for that day.

Roster Check is **not** in phase 1. It looked like free reuse and isn't: the
backend half nearly is — `getRosterProfiles` already fans out to the same
character lookup — but `roleForProfiles` reads the retail `SPECS` table, which
Classic talent trees have no equivalent of, and every visible column is
score/ilvl/parse, so `RosterCard`, `RosterRows`, `RosterSummary` and their CSS
(~950 lines) are a rebuild, not a reskin. One character page first; revisit if
anyone asks.

## Routing: its own section, not a variant

```
/forever                          index + search (no realm field)
/forever/$region/$name            character          ($name = firstname-surname)
```

A separate section, separate nav, separate accent (antique gold against the
same navy ground, so it reads as the same app's other wing). The retail routes
are untouched; `/forever` carries no raid/M+ search params, no partition
picker, no metric toggle.

The header carries a two-state **Retail / Forever switch**, not a "back to the
retail site" link. People play both; the switch says which game you are looking
at and moves you between them in one click. It is the first thing in the header
on every Forever page, and the retail header needs the mirror of it.

**Storage stays on the existing key.** Characters are keyed
`(region, realm, name)` through the DB unique index, the directory table,
roster JSON and every cache key. Forever has no realm, so the reserved slug
`forever` goes in that column: no migration, no new column, no second code
path through persistence. (No retail realm slug is `forever` today —
`generated/realmSlugs.ts` has none.)

The game version is explicit at the API boundary (`game: Game = RETAIL |
FOREVER` on `Query.character` and friends) and a sentinel in storage. The API
derives the realm from the game, never the other way round:

- `game: FOREVER` takes no realm argument; the resolver fills in `forever`.
- `game: RETAIL` with `realm: "forever"` is rejected as an unknown realm, so a
  retail URL like `/eu/forever/rhenna-thornvale` cannot reach Forever data
  through the retail page.

## Keeping Forever out of retail surfaces

The sentinel only stays invisible if everything that lists characters skips
it. Three places list characters, and **none of them is fed only by the M+
crawl**:

| Surface | Fed by | What to do |
| --- | --- | --- |
| Directory → autocomplete | the leaderboard crawl **and every Blizzard profile lookup** (`persistence.ts` `persistBlizzardProfile` calls `upsertDirectory`) | skip `upsertDirectory` when `isForever(realm)` |
| Sitemap | every row in `characters`, filtered by `isKnownRealm` (`persistence.ts` `getSitemapCharacters`) | `isKnownRealm` must stay **false** for `forever`; add an explicit `!isForever` filter too, so the intent survives a later change to `isKnownRealm` |
| Character suggestions | `searchDirectory`, plus realm prefix matching | covered by the directory fix; `realmSlugsStartingWith` never returns `forever` since it is not in `REALM_SLUGS` |

Add a test per row: look up a Forever character, then assert it is absent from
the directory, the sitemap output and suggestions.

## The diff

**New** — `apps/frontend/src/routes/forever.*.tsx` (three routes), a Forever
theme override (accent + heading font), and Forever-shaped components:
`ReadinessPanel`, `CheckTile`, and a gear item row that leads with enchant
state instead of item level.

**Reused as-is** — the page chassis and atmospheric background, `Page`,
`SectionTitle` (recoloured by the theme), the gear data path end to end,
search history.

**Dropped** — M+ season picker, raid/partition pickers, Raider.IO colour scale,
spec-meta, the alts panel (no M+ to correlate on), the rankings panel (until
WCL).

**Backend**

- `helpers.ts`: `isForever(realm)`. `resolveRealm` short-circuits on the
  reserved slug so the `REALM_SLUGS` fallback never mangles it.
  `isKnownRealm` is left alone (see above).
- One shared URL/namespace helper for the **character-scoped** URLs, replacing
  four hand-built strings: `blizzard.services.ts:118` (profile + media),
  `:233` (equipment), `achievements.service.ts:70`,
  `progression.service.ts:71`.

```ts
export const profileBase = (region: string, realm: string, name: string) =>
  isForever(realm)
    ? `https://${region}.api.blizzard.com/profile/wow/character/${name.toLowerCase()}`
    : `https://${region}.api.blizzard.com/profile/wow/character/${realm}/${name.toLowerCase()}`;

export const ns = (kind: "profile" | "static" | "dynamic", region: string, game: Game) =>
  `namespace=${kind}-${game === "FOREVER" ? "forever-" : ""}${region}&locale=en_US`;
```

  Two other namespace sites are **not** character-scoped and take the game,
  not a realm: item media (`blizzard.services.ts` `resolveItemIcons`, which
  rewrites the namespace on Blizzard's own href to `static-{region}`) and the
  M+ season index (`progression.service.ts:115`, which Forever never calls).
- `blizzard.mapper.ts`: `guild.realm.name` is read unconditionally and Forever
  guilds have no realm — every guilded Forever character would throw. Make
  `guild.realm` optional. (`active_spec` being absent is already handled,
  #155.)
- `characterProfile.service.ts`: for Forever, Raider.IO and (until proven
  otherwise) WarcraftLogs resolve to `null`. The existing `*Requested` flags
  already do this — the Forever query simply doesn't request them.
- `progression.service.ts`: **not a flag.** `fetchProfile` fetches the M+
  season index and both keystone seasons before raids, and treats a raids 404
  as "character not found". Forever needs its own `fetchForeverProgression`:
  raids only, no season index, same stale-snapshot fallback. Its raid list
  comes from a Forever `RAIDS` table, not the retail one the mapper reads
  today.
- New GraphQL fields the readiness panel needs: `talents` (per-tree point
  totals only — see below), `professions`, and a derived
  `readiness { gaps, checks }`. Derive the checks server-side so any later
  roster view and the character page cannot disagree.
- Forever seasonal data, all `SEASON-CONFIG:` tagged and kept in
  `scripts/season-config.mts` alongside the retail inputs: enchantable slots
  (per game), the raid list, the target raid, attunement quest IDs, and the
  cap table (hit/defence per class).

## Deliberately not doing

- **Directory, autocomplete, sitemap for Forever.** The crawl that seeds them
  has no Forever equivalent, and a sitemap of only looked-up characters is
  not worth it. Lookups are typed; the "recently viewed" strip is local
  history. This is a decision to exclude, not an absence — see "Keeping
  Forever out of retail surfaces" for what enforces it.
- **WCL parses.** Add the rankings panel the day someone confirms a partition.
- **Roster Check.** See above — the reuse is in the half that was already
  cheap. Two screens is the whole of phase 1.
- **Per-class enchant rules.** Phase 2.
- **Drawing the talent tree.** Blizzard hosts a Forever armory page per
  character, community-reported as
  `worldofwarcraft.blizzard.com/<locale>/forever/<region>/armory/character/<firstname>-<surname>`
  — buildable from region and name alone, with the real icons and tooltips,
  and it does not go stale when talents are rebalanced. Build shows the
  summary (`31 / 20 / 0`, the spec name) and links out for the detail.
  Embedding was the first idea and is not available: wowhead.com sends
  `X-Frame-Options: DENY` and the Blizzard armory sends `SAMEORIGIN`, so
  neither can be iframed. Verify the URL shape in step 0.
- **A `game` column.** The reserved realm slug carries it in storage.
- **Rulesets.** The profile carries one (PvP / Normal / RP); show it as a
  label if it is cheap, never key on it — names are unique per region.

## Known design debt

The live `WOW_QUALITY_COLORS` (`packages/ui/src/colors.ts`) are hard to read
on the navy ground: `#0070dd` (rare) is 4.0:1 and `#a335ee` (epic) 3.95:1 on
`#080e1c`. That clears 3:1 but not the 4.5:1 WCAG AA needs for item names at
body size. The mockups use lightened `#4aa3ff` (7.3:1) and `#c08bff` (7.7:1).
This affects the retail pages today too; fix it there first and Forever
inherits it.

Canvas fixes to make before it is used as the build reference:

- Equipment header and the Enchants tile say "10 of 12 enchanted"; the gear
  grid has 10 enchantable slots, 7 enchanted.
- Drop the wrong-enchant flag on the bracers (phase 2).
- Replace the populated Rankings panel with nothing for phase 1.

## Phase 1, in order

1. Finish step 0 (the "still to verify" list above).
2. Retail fixes that stand on their own: the quality colours, the
   `guild.realm` guard.
3. The isolation work and its tests — before any Forever character can be
   looked up in production.
4. The Forever character page: gear + enchants + raids + professions + build
   summary, with the not-found copy for privacy and level-10.
5. The cap table and attunement checks, if people are looking characters up.
