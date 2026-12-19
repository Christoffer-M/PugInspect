# Supporting WoW: Forever — design stab

Status: proposal, nothing implemented. Written 2026-12-02, revised 2026-12-19
after a review against the code and post-launch community API reports. Step 0
was verified against the live API on 2026-12-19.
Screens: [PugInspect Forever canvas](https://claude.ai/artifact/Bte2ptArjxeLhLtPgyGYZd)
(private; names, items and numbers on it are placeholder).

## What Forever is, for our purposes

Blizzard's third game version (BlizzCon 2026, launched 2026-11-04). "Classic+":
level cap 60, new race/zones/dungeons/raids, included with a sub.

What that means for an applicant-vetting tool:

| PugInspect feature | Forever |
| --- | --- |
| Profile, gear | yes (Blizzard profile API, verified 2026-12-19) |
| Item level | **no** — neither the profile nor any equipped item carries one (verified) |
| Raid progression | **not from `/encounters/raids`** — it answers 200 with no data for every character tried. Boss kill counts come from `achievements/statistics` instead (verified) |
| Mythic+ rating / best runs / leaderboard crawl | no — `mythic-keystone-profile` is an empty shell and the season index 404s (verified) |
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

### Verified on 2026-12-19, with our own client credentials

Client-credentials token from `oauth.battle.net/token` (the endpoint the
backend already uses), `locale=en_US`. Most of it was checked on EU; US was
spot-checked and returned the same shapes. Characters were found through
guild rosters: `/data/wow/guild/{slug}` takes plain-word slugs, so `progress`,
`vanilla` and `dragonslayers` each gave dozens of level 60s. Trimmed sample
responses are in [`forever-api-samples/`](forever-api-samples/README.md).
The test character used there is `garretz-garretz` (EU, level 60 warrior).

- **Namespaces and paths: confirmed.** `profile-forever-{region}`,
  `dynamic-forever-{region}` and `static-forever-{region}` all work, and
  Blizzard's own hrefs pin static to `static-1.60.1_70399-forever-{region}`.
  Character URLs are realmless `/profile/wow/character/{first}-{surname}`.
  Non-ASCII slugs work when percent-encoded (`warch%C3%ADef-…` → 200). An
  unknown character returns 404 with the usual `BLZWEBAPI00000404` body.
- **`ruleset/index`** (`dynamic-forever-eu` and `-us`): ids 1, 2, 3 and 15.
  `/data/wow/ruleset/{id}` gives `name` (`Normal`, `Roleplay PvP`, …),
  `status` and an `auctions` link. The realm, connected-realm, pvp-season and
  mythic-keystone season indexes all 404.
- **Profile body:** has `surname`, `ruleset {id, name}`, `name_search`
  (`"First Surname"`) and `is_remix`. It has **no `realm`**, **no
  `active_spec`**, **no `average_item_level` / `equipped_item_level`**, and
  `active_title` only when the character has set one. `guild` is
  `{name, id, slug, faction}` with **no `realm`**. The guild endpoint carries
  `ruleset` instead.
- **`/equipment`:** 200. Slots include `SHIRT`, `TABARD`, `RANGED` and `AMMO`,
  and `equipped_item_sets` (tier sets) is present. **No item has a `level`**,
  so there is no item level to show or average. `enchantments[]` has the
  retail shape (`display_string`, `source_item`, `enchantment_id`,
  `enchantment_slot: {type: PERMANENT}`). Armor kits (`Thick Armor Kit`) and
  reputation shoulder enchants (`Flame Mantle of the Dawn`) appear there as
  ordinary enchantments. No sockets were seen. Items 4 to 6 digits long
  (e.g. 278920) are Forever-new.
- **Item icons:** `/data/wow/media/item/{id}` in `static-forever-{region}`
  answers 200 for both new and Classic item ids. Icons are served from
  `render.worldofwarcraft.com/forever-eu/icons/…`. `/data/wow/item/{id}`
  404s for every id tried, in both the unpinned and pinned namespace. We only
  call media, so this does not affect us, but `resolveItemIcons` has to keep
  the `forever-` in the namespace.
- **`/character-media`:** 200 for every character tried. The asset keys are
  `main-raw`, `main-sd-raw`, `avatar` and `avatar-sd`, so the existing
  `key === "avatar"` lookup works. The hours-long 404 after a character first
  appears was not seen, because every character tried was old enough.
- **`/encounters`:** 200 with `dungeons` and `raids` links.
  **`/encounters/raids` answers 200 with only `_links` + `character` (no
  `expansions`) for every one of the 43 level 60s tried** (40 random EU, two
  hand-picked, one US). That includes a warrior with an Onyxia kill and the
  `Conqueror of the Lair` achievement. `/encounters/dungeons` is `_links`
  only. Blizzard does not populate this endpoint for Forever.
- **Boss kills live in `/achievements/statistics`**, under category
  `Dungeons & Raids` → sub-category `Boss Kills`, as
  `{id, name: "Onyxia kills (Onyxia's Lair)", quantity, last_updated_timestamp}`.
  Only bosses the character has killed are listed. The parent category also
  has `Total 10-player raids entered` / `20-player` / `40-player` counters.
  The warrior above has 29 ten-player raid entries but no boss-kill
  statistic for any ten-player raid. Either Forever's new raids have no kill
  statistics yet, or they use a name we did not recognise. `/achievements`
  has a `Raids` category (`Conqueror of the Lair`).
- **`/statistics`: caps can be read directly.** `melee_hit`, `ranged_hit` and
  `spell_hit` are `{rating_bonus, value, rating_normalized}`, with `value` as
  a percentage. They include talents: a mage showed 6.0 / 6.0 / 12.0 and a
  rogue 15 / 12 / 15. `defense` is `{base, effective}` (300 / 364 on a
  geared tank). Retail-only fields (`mastery`, `versatility`, `avoidance`, …)
  are present and zero. `armor.base` can underflow (`4294967182`), so read
  `effective`.
- **`/specializations`:** `specialization_groups[]` holds 2 groups (dual spec),
  each with `is_active` and `specializations[3]`. Each tree has
  `specialization {id, name}`, `specialization_name`, `spent_points` and
  `talents[] {talent {id, name}, spell_tooltip {spell, description, cast_time,
  power_cost}, talent_rank}`. The active group adds up to 51 at level 60
  (e.g. 4 / 15 / 32). That is everything the `31 / 20 / 0` summary needs.
  The spec name has to be derived (the highest-points tree in the active
  group), since the profile has no `active_spec`.
- **`/professions`:** `primaries[]` and `secondaries[]` (cooking, fishing,
  first aid), each `{profession {id, name}, tiers[1] {skill_points,
  max_skill_points, tier, known_recipes[]}}`. `max_skill_points` is the cap
  of the rank the character has trained (e.g. 204 / 225), not 300. "Capped"
  therefore means `skill_points === 300`.
- **`/quests/completed`:** 200, `quests[] {id, name}` (around 1000–1250 for a
  level 60). **Classic quest ids are kept**: Onyxia attunement
  `6502 Drakefire Amulet` and `6501 The Dragon's Eye` appear for the
  characters who did it. New Forever quests sit around 94000–100400. The
  Molten Core attunement (`7848`) and Blackwing Lair (`7761`) were not
  completed by any character we sampled, so they are still unconfirmed.
- **`/mythic-keystone-profile`:** 200 with only `current_period {period {id}}`
  and `character`. It is an empty shell.
- **`/achievements`:** 200, the retail shape (`total_points`,
  `achievements[]`, `category_progress[]`, `recent_events[]`).
- `hunter-pets` 404s for a non-hunter, even though hunter profiles carry the
  link. Not needed.
- **Armory URL:**
  `https://worldofwarcraft.blizzard.com/en-gb/forever/eu/armory/character/{first}-{surname}`
  → 200, and so does `en-us/forever/us/…` for a US character. An unknown
  character gives **500, not 404**, so a link built for a character we
  could not load may land on an error page. Only link it after our own
  lookup has succeeded. `X-Frame-Options: SAMEORIGIN`, as expected.
- Privacy 404 seen in passing: one level 60 listed on a guild roster 404s on
  the profile API. That matches the "Community Sites and Apps" report.

### What this changes in the plan

- **The raids panel cannot use the retail progression path.**
  `fetchForeverProgression` should read `achievements/statistics` boss kills,
  with a Forever table mapping statistic ids to raid bosses, instead of
  `/encounters/raids`. Until we know which statistics Forever's own raids
  use, the panel can only show the Classic raids (Onyxia confirmed). Ship
  phase 1 with that, or leave raids out, rather than show an empty
  progression box. Do **not** treat an empty `/encounters/raids` as "not
  found".
- **No item level anywhere.** The "gear data path, reused end to end" below
  is wrong as written: `gear.mapper.ts` reads `it.level.value`
  unconditionally (item rows and `computeEquippedItemLevel`), and
  `blizzard.mapper.ts` / `persistence.ts` read `equipped_item_level`. Forever
  gear needs `level` to be optional and an item row that shows quality, not
  item level, which the canvas already leads with. The directory and
  `itemLevel` columns get `null`.
- **Caps are free:** no per-item summing, and no hit/defence math beyond the
  cap table.
- **Enchant check:** decide whether armor kits and reputation shoulder
  enchants count as "enchanted". They come through as ordinary enchantments.
- **Armory link:** only after a successful lookup (an unknown name gives a
  500 page).

### Still to verify

- Which `achievements/statistics` entries, if any, record kills in
  Forever's new (10-player) raids. This needs a character known to have
  killed one of them, or the raid's boss names.
- Molten Core / Blackwing Lair attunement quest ids. Classic ids are
  probably kept, as 6502 is, but no character we sampled had done them.
- The `character-media` delay after a character first appears.
- KR / TW (only EU and US were probed).
- Whether WarcraftLogs has a Forever partition (not an API question for
  Blizzard).

**Availability gotchas the product has to handle**

- A character 404s until it is **level 10 and has logged out** once.
- A character also 404s if the player has turned off Battle.net *Privacy →
  Game Data & Profile → Community Sites and Apps* — while still visible in the
  in-game armory and guild roster. Our "not found" message must say both
  things, not just "check the spelling".
- `character-media` can stay 404 for **hours** (reports of overnight to ~12h)
  after the character first appears. The avatar needs a fallback (the canvas
  already draws a class-coloured initial).
- `/data/wow/item/{id}` 404s in `static-forever` (verified for every id we
  tried). Item icon lookup (`blizzard.services.ts` `resolveItemIcons`) uses
  `/data/wow/media/item/{id}`, and that answered 200 in
  `static-forever-{region}`, so icons should mostly work. The gear row should
  still look right with no icon.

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
Judging *which* enchant is right for the class needs a per-class enchant
table — that is phase 2, and the canvas does not show it.

**Rankings are not on the phase 1 page.** A panel that is empty for every
character is the same noise as an always-green tile. When WarcraftLogs opens
a Forever partition, add the panel then, reusing `ParsePill` and
`getParseColor` with the retail colour scale. The canvas leaves it out.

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
`SectionTitle` (recoloured by the theme), the gear data path (with `level`
made optional; Forever items have none, see step 0), search history.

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
- `gear.mapper.ts`, `blizzard.mapper.ts`, `persistence.ts`: Forever has no
  item level (no `level` on items, no `equipped_item_level` /
  `average_item_level` on the profile). Make these optional and return `null`
  for Forever instead of throwing.
- `progression.service.ts`: **not a flag.** `fetchProfile` fetches the M+
  season index and both keystone seasons before raids, and treats a raids 404
  as "character not found". Forever needs its own `fetchForeverProgression`:
  no season index, same stale-snapshot fallback. It reads boss kills from
  `achievements/statistics` (`Dungeons & Raids` → `Boss Kills`), because
  `/encounters/raids` is empty for Forever (step 0). A Forever
  `SEASON-CONFIG:` table maps statistic ids to raid and boss.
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
  neither can be iframed. URL shape verified in step 0. Link only after our
  own lookup succeeds, because an unknown name gives a 500 page there.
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

The canvas matches the phase 1 scope as of 2026-12-19: enchant counts agree
between the header, the Enchants tile and the gear grid (8 of 10), there is no
wrong-enchant flag, and there is no Rankings panel.

## Phase 1, in order

1. ~~Finish step 0~~ — done 2026-12-19. What is left on its "Still to
   verify" list does not block the character page. It only limits the raids
   panel and the MC/BWL attunement checks.
2. Retail fixes that stand on their own: the quality colours, the
   `guild.realm` guard.
3. The isolation work and its tests — before any Forever character can be
   looked up in production.
4. The Forever character page: gear + enchants + raids + professions + build
   summary, with the not-found copy for privacy and level-10.
5. The cap table and attunement checks, if people are looking characters up.
