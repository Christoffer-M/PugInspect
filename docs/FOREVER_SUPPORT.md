# Supporting WoW: Forever — design stab

Status: proposal, nothing implemented. Written 2026-12-02.
Screens: [PugInspect Forever canvas](https://claude.ai/artifact/Bte2ptArjxeLhLtPgyGYZd)
(private; names, items and numbers on it are placeholder).

## What Forever is, for our purposes

Blizzard's third game version (BlizzCon 2026, launched 2026-11-04). "Classic+":
level cap 60, new race/zones/dungeons/raids, included with a sub.

What that means for an applicant-vetting tool:

| PugInspect feature | Forever |
| --- | --- |
| Profile, gear, item level | yes (Blizzard profile API) |
| Raid progression | yes, but a different raid set |
| Mythic+ rating / best runs / leaderboard crawl | **does not exist** |
| Raider.IO recent runs + score colour | no (no M+) |
| WarcraftLogs parses | **unverified** — WCL may or may not have a Forever partition |
| Enchants / sockets / tier sets | different rules at level 60 |
| Character directory, autocomplete, sitemap | fed by the M+ leaderboard crawl → **no source** |

The two numbers the whole retail product leads with — M+ score and parse
percentile — are gone. So this is not a port of the character page with fields
blanked out; it is a different page answering a different question.

## Step 0 — verify before building anything

Community reports (post-launch Blizzard forum threads) say:

- namespaces are `profile-forever-{region}`, `static-forever-{region}`,
  `dynamic-forever-{region}`
- **characters are realmless**: the path is
  `/profile/wow/character/{firstname}-{surname}`, names unique per region;
  realm-scoped paths 404

None of this is from Blizzard's published docs. Probe it first with our own
client credentials:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" "https://eu.api.blizzard.com/profile/wow/character/<name>-<surname>?namespace=profile-forever-eu&locale=en_US"
```

Check the same for `/equipment`, `/character-media`, `/achievements`, and
whether the profile body carries a `realm` object at all. Also check whether
talents and professions are exposed — the page below leans on both. If
equipment 404s, stop; there is no product here.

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
professions / raids / rankings.

Rankings are drawn as they will look once WarcraftLogs opens a Forever
partition — the retail parse colour scale and pill, best and median at the top,
per-boss underneath. Until that partition exists the panel keeps its frame and
says so in one line, rather than vanishing and leaving people to wonder whether
it failed to load.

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
path through persistence. The game version is explicit at the API boundary
(`game: Game = RETAIL | FOREVER` on `Query.character` and friends) and a
sentinel in storage. That split is the whole trick — an honest contract where
clients see it, zero churn where they don't.

## The diff

**New** — `apps/frontend/src/routes/forever.*.tsx` (three routes), a Forever
theme override (accent + heading font), and Forever-shaped components:
`ReadinessPanel`, `CheckTile`, and a gear item row that leads with enchant
state instead of item level.

**Reused as-is** — the page chassis and atmospheric background, `Page`,
`SectionTitle` (recoloured by the theme), `ParsePill` and `getParseColor` for
the rankings panel, the gear data path end to end, raid progression, search
history.

**Dropped** — M+ season picker, raid/partition pickers, Raider.IO colour scale,
spec-meta, the alts panel (no M+ to correlate on).

**Backend**

- `helpers.ts`: `isForever(realm)`, and `resolveRealm` short-circuits on the
  reserved slug so the REALM_SLUGS fallback never mangles it and
  `isKnownRealm` counts it as known.
- One shared URL/namespace helper replacing four hand-built strings —
  `blizzard.services.ts:118` (profile + media), `:233` (equipment), `:284`
  (item media, `static-`), `achievements.service.ts:70`,
  `progression.service.ts:71` and `:115`:

```ts
export const profileBase = (region: string, realm: string, name: string) =>
  isForever(realm)
    ? `https://${region}.api.blizzard.com/profile/wow/character/${name.toLowerCase()}`
    : `https://${region}.api.blizzard.com/profile/wow/character/${realm}/${name.toLowerCase()}`;

export const ns = (kind: "profile" | "static" | "dynamic", region: string, realm: string) =>
  `namespace=${kind}-${isForever(realm) ? "forever-" : ""}${region}&locale=en_US`;
```

- `characterProfile.service.ts`: for Forever, Raider.IO and (until proven
  otherwise) WarcraftLogs resolve to `null`, and `ProgressionService` returns
  raid progression only. A flag on the existing `Promise.allSettled` block.
- New GraphQL fields the readiness panel needs: `talents` (per-tree point
  totals only — see below), `professions`, and a derived
  `readiness { gaps, checks }`. Derive the checks server-side so the roster
  rows and the character page cannot disagree.
- Gear: `ENCHANTABLE_SLOTS` becomes per-game and the cap table
  (hit/defence per class) is new seasonal data — both `SEASON-CONFIG:` tagged.

## Deliberately not doing

- **Directory, autocomplete, sitemap for Forever.** All three are fed by the
  M+ leaderboard crawl, which has no Forever equivalent. Lookups are typed;
  the "recently viewed" strip is local history. Revisit if Blizzard ships a
  Forever leaderboard.
- **WCL parses.** The panel is drawn and labelled; wire it the day someone
  confirms a partition.
- **Roster Check.** See above — the reuse is in the half that was already
  cheap. Two screens is the whole of phase 1.
- **Drawing the talent tree.** Blizzard hosts a Forever armory page per
  character at
  `worldofwarcraft.blizzard.com/<locale>/forever/<region>/armory/character/<firstname>-<surname>`
  — buildable from region and name alone, with the real icons and tooltips,
  and it does not go stale when talents are rebalanced. Build shows the
  summary (`31 / 20 / 0`, the spec name) and links out for the detail.
  Embedding was the first idea and is not available: wowhead.com sends
  `X-Frame-Options: DENY` and the Blizzard armory sends `SAMEORIGIN`, so
  neither can be iframed. Verify the armory URL shape in step 0; it is
  community-reported like everything else here.
- **A `game` column.** The reserved realm slug carries it in storage.
- **Hardcore / fresh-realm variants**, if those turn out to be separate
  namespaces. Same trick, another reserved slug.

## Known design debt in what's drawn

The live `WOW_QUALITY_COLORS` fail contrast on this navy ground — `#0070dd`
(rare) and `#a335ee` (epic) both land under 3:1. The mockups use lightened
`#4aa3ff` and `#c08bff`. That is a bug on the retail pages too, not just here.

## The uncomfortable question

Forever's Group Finder culture is level-60 Classic+: no score, no ilvl arms
race, probably no parse ecosystem at launch. The readiness check is a real
product — it is what people currently eyeball by hand — but it is a *new*
product, not a reskin, and the parts that make it good (talents, professions,
caps) are exactly the parts of the API nobody has confirmed yet. Phase 1 is
therefore: step 0, then the character page with gear + enchants + raids only,
and see whether anyone looks it up before building the cap tables.

## Housekeeping found on the way

`AGENTS.md` points at `docs/SEASONAL_UPDATES.md`, which isn't in the repo.
Whatever lands here needs that checklist to exist first, since Forever adds a
second set of seasonal constants (raids, enchantable slots, stat caps) that
must travel together.
