# Supporting WoW: Forever — design stab

Status: phase 1 built in PR #158, not merged. Written 2026-12-02, revised
2026-12-19 after a review against the code and post-launch community API
reports. Step 0 was verified against the live API on 2026-12-19. Revised
2026-12-20: Forever is a **separate backend module with its own tables**, not
a reserved realm inside the retail data path (see "Architecture"). Revised
2026-12-21 to record the choices PR #158 made and what PR #157 ended up
changing. Revised 2026-12-23: item level and GearScore are shown, see "Item
level and GearScore". Revised 2026-12-24: the character view, see "The gear
section".
Screens: [PugInspect Forever canvas](https://claude.ai/artifact/Bte2ptArjxeLhLtPgyGYZd)
(private; names, items and numbers on it are placeholder).

## What Forever is, for our purposes

Blizzard's third game version (BlizzCon 2026, launched 2026-11-04). "Classic+":
level cap 60, new race/zones/dungeons/raids, included with a sub.

What that means for an applicant-vetting tool:

| PugInspect feature | Forever |
| --- | --- |
| Profile, gear | yes (Blizzard profile API, verified 2026-12-19) |
| Item level | **not from the profile or equipment** (verified), but each item's level can be looked up, see "Item level and GearScore" |
| Raid progression | **not from `/encounters/raids`** — it answers 200 with no data for every character tried. Boss kill counts come from `achievements/statistics` instead (verified) |
| Mythic+ rating / best runs / leaderboard crawl | no — `mythic-keystone-profile` is an empty shell and the season index 404s (verified) |
| Raider.IO recent runs + score colour | no |
| WarcraftLogs parses | WCL has Forever (`forever.warcraftlogs.com`), but our API key gets a 401 there until its owner opts in to new rate limits on their WCL profile. Check first whether those limits also apply to the retail site |
| Enchants / sockets / tier sets | different rules at level 60 |
| Character directory, autocomplete, sitemap | not for Forever — and with its own tables, nothing reaches the retail ones |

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
  so item level has to come from elsewhere (see "Item level and GearScore").
  `enchantments[]` has the
  retail shape (`display_string`, `source_item`, `enchantment_id`,
  `enchantment_slot: {type: PERMANENT}`). Armor kits (`Thick Armor Kit`) and
  reputation shoulder enchants (`Flame Mantle of the Dawn`) appear there as
  ordinary enchantments. No sockets were seen. Items 4 to 6 digits long
  (e.g. 278920) are Forever-new.
- **Item icons:** `/data/wow/media/item/{id}` in `static-forever-{region}`
  answers 200 for both new and Classic item ids. Icons are served from
  `render.worldofwarcraft.com/forever-eu/icons/…`. `/data/wow/item/{id}`
  404s for most ids (3 of 17 answered for the test character on 2026-12-22;
  none of the ids first tried did). For icons we only call media, but `resolveItemIcons` has to keep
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

- **The raids panel cannot use the retail progression path.** Forever's
  raid kills come from `achievements/statistics` boss kills, with a Forever
  table mapping statistic ids to raid bosses, not from `/encounters/raids`.
  Until we know which statistics Forever's own raids use, the panel can only
  show the Classic raids (Onyxia confirmed). Ship phase 1 with that, or leave
  raids out, rather than show an empty progression box.
- **No item level in the profile API.** The retail gear path is built on item level
  (`gear.mapper.ts` reads `it.level.value` for every row and for
  `computeEquippedItemLevel`; the profile mapper and persistence read
  `equipped_item_level`). Forever gets its own gear mapper whose item row
  leads with quality and enchant state, as the canvas does.
- **Together these settled the architecture.** With no realm, no item level,
  no `active_spec`, an empty raids endpoint and no M+, Raider.IO or (yet) WCL,
  the retail profile mapper, progression service, gear mapper and
  Raider.IO/WCL paths would each need a Forever branch. What is actually
  shared is plumbing, not data. See "Architecture".
- **Caps are free:** no per-item summing, and no hit/defence math beyond the
  cap table.
- **Enchant check:** armour kits and reputation shoulder enchants come
  through as ordinary enchantments, and they count as enchanted (decided in
  PR #158).
- **Armory link:** only after a successful lookup (an unknown name gives a
  500 page).

### Still to verify

- Which `achievements/statistics` entries, if any, record kills in
  Forever's new (10-player) raids. This needs a character known to have
  killed one of them, or the raid's boss names.
- Molten Core / Blackwing Lair attunement quest ids. Classic ids are
  probably kept, as 6502 is, but no character we sampled had done them.
- The `character-media` delay after a character first appears.
- KR / TW (only EU and US were probed). PR #158's search offers only EU and
  US; a direct `/forever/kr/...` or `/forever/tw/...` link still works.
- What opting our WarcraftLogs key in to Forever does to its rate limits.

**Availability gotchas the product has to handle**

- A character 404s until it is **level 10 and has logged out** once.
- A character also 404s if the player has turned off Battle.net *Privacy →
  Game Data & Profile → Community Sites and Apps* — while still visible in the
  in-game armory and guild roster. Our "not found" message must say both
  things, not just "check the spelling".
- `character-media` can stay 404 for **hours** (reports of overnight to ~12h)
  after the character first appears. The avatar needs a fallback (the canvas
  already draws a class-coloured initial).
- `/data/wow/item/{id}` 404s in `static-forever` for most ids. Item icon lookup (`blizzard.services.ts` `resolveItemIcons`) uses
  `/data/wow/media/item/{id}`, and that answered 200 in
  `static-forever-{region}`, so icons should mostly work. The gear row should
  still look right with no icon.

## The product: a readiness check, not a scoreboard

At sixty there is no rating to sort by, and item level barely spreads (it and
GearScore are in the header as context, not as the verdict). What a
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
canvas). The header doesn't name it since 2026-12-24: the only active check,
enchants, is the same for every raid. Bring it back with the first check that
depends on the raid. Phase 1: one target raid from season config, no picker. The plan
was the current Forever raid, but no Forever raid has known kill statistics
yet (see "Still to verify"), so PR #158 sets Onyxia's Lair (statistic 1098),
the one raid we can read kills for. Switch it to the current Forever raid
once its statistics are known. A picker is a later addition if raid leads
ask for it.

**Enchant check, phase 1 scope:** enchanted or not, per enchantable slot.
PR #158 counts 11 enchantable slots: head, shoulders, back, chest, wrists,
hands, legs, feet, main hand, plus off hand only when it holds a shield or
a weapon and ranged only when it holds a bow, gun or crossbow (not a wand,
thrown weapon, relic or held-in-off-hand item). Armour kits and reputation
shoulder enchants count.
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

## Architecture: a separate module, shared plumbing

Forever is its own backend module with its own tables, GraphQL types and
frontend routes. It shares the app and the plumbing, not the retail data
path.

The first version of this doc stored Forever characters under a reserved
realm slug `forever` in the retail `characters` table, to avoid a migration.
That turned out to cost more than it saved: every retail surface that lists
or looks up characters (the directory and autocomplete, the sitemap,
suggestions, the crawler, roster JSON, the SEO character page and og card)
needed a guard against the slug, and every future one would too. The
guards were written (PR #156, about 340 lines over 13 files) and then
dropped in favour of this.

**Shared (no Forever knowledge inside):**

- the Blizzard OAuth token (`BlizzardService.getToken`) and the upstream
  timeout
- `dedupeInFlight`, `markCache` / `markStale` and the stale-snapshot
  fallback pattern
- item icon lookup: `resolveItemIcons` takes the static namespace as a
  parameter instead of hard-coding `static-{region}`, and the icon cache
  keys on namespace + item id
- the expired-snapshot purge (#134) covers the Forever snapshot table too
- `@repo/ui`, the page chassis and atmospheric background, `Page`,
  `SectionTitle`, search history, the header (with the Retail / Forever
  switch)

**Forever's own:**

- **Tables.** `forever_characters` keyed `(region, name)` (`name` =
  lowercase `first-surname` slug), with `surname`, `ruleset`, class, level,
  `updated_at`; and `forever_snapshots` keyed `(character_id, kind)`
  holding raw JSON per endpoint (`profile`, `equipment`, `media`,
  `statistics`, `achievement_statistics`, `specializations`,
  `professions`, `quests`) with `fetched_at` / `expires_at`. One migration.
  No retail table gains a row or a column.
- **Service.** `apps/backend/src/schema/services/forever/` —
  `ForeverService` with its own URL/namespace helpers
  (`/profile/wow/character/{first}-{surname}`,
  `profile-forever-{region}`), fetching the endpoints above in one
  `Promise.allSettled`, a 404 cache like retail's, and the stale fallback.
  Types are written from the samples in `forever-api-samples/`.
- **Mappers.** Profile (no realm, no `active_spec`: the spec is the
  highest-points tree in the active specialization group), gear (no item
  level; enchant state per slot), build (per-tree points), professions
  (capped = `skill_points === 300`), raid kills from boss-kill statistics,
  and `readiness { gaps, checks }` derived server-side.
- **GraphQL.** `Query.foreverCharacter(region: String!, name: String!):
  ForeverCharacter` and its own types. No `game` argument on the retail
  `Query.character`; the retail schema does not change.
- **Seasonal data.** A Forever section in `scripts/season-config.mts`,
  `SEASON-CONFIG:` tagged: enchantable slots, raid list and boss statistic
  ids, the target raid, attunement quest ids, the cap table (hit/defence
  per class).
- **Frontend.** `apps/frontend/src/routes/forever.*.tsx` (index, character),
  a Forever theme override (accent + heading font), `ReadinessPanel`,
  `CheckTile`, and a Forever gear row that leads with enchant state.
- **SEO.** If Forever pages get server-rendered meta or an og card, they get
  their own routes; the retail ones are untouched.

**What this buys:** the retail code path does not change at all, apart from
the header switch and the two small plumbing changes above (icon namespace
parameter, purge covering one more table). Nothing needs to be guarded,
because nothing Forever is ever written where retail reads. Deleting Forever
later is deleting a folder, a route file and two tables.

**What it costs:** one migration, and a second, smaller set of mappers. The
gear and profile mappers would have needed Forever branches anyway.

## Item level and GearScore

Added 2026-12-23. Retail sends `level` on every equipped item; Forever leaves
it out, and Blizzard's item endpoint knew 3 of 17 items on our test character.
So `forever/itemLevels.ts` loads the levels from the game's own item table:

- **Source.** The `ItemSparse` table of the newest `wowf` build, as a CSV from
  wago.tools (`/db2/ItemSparse/csv?product=wowf&useHotfixes=1`, about 26,000
  items, 7 MB). Their `llms.txt` and `robots.txt` allow automated use of these
  CSVs and ask clients to reuse a copy.
- **`useHotfixes=1` is required.** Without it only 3 of the 17 items are there;
  with it all 17, at the levels Wowhead's Forever tooltips show.
- **Once a day**, into `forever_item_levels`. Page views only read our table. A
  failed download is retried after 1, 5 and 15 minutes, then hourly, and the
  saved levels stay. The table is game
  files, not API data, so the 30-day prune leaves it alone.
- **A fixed level per id works here, not on retail**, where one item id drops at
  many levels.
- **Never use Classic data.** Ids are shared but levels differ: Onyxia Blood
  Talisman (18406) is 65 in Forever and 74 in Classic.
- **If Blizzard starts sending `level`**, the service already prefers it.
- An item too new for our copy has no level until the next refresh: the header
  then reads "~64", and GearScore "739+".
- Shirt, tabard and ammo are not counted.
- **The average follows the game's character panel**, not TacoTip's: 16 slots,
  no ranged weapon, an empty slot counts as 0. Checked in game on 2026-12-24
  (Ceases Cease: 61.00 fully geared, 44.06 with four items off, where TacoTip
  says 60.2 and 57.9). The header rounds it, as the inspect window seems to
  (Milvus Marckx: 59.63, shown as 60.00). Counting a two-hander for both hands
  is retail's rule and not confirmed on Forever.

Wowhead's tooltip endpoint was the first version. It was dropped because their
staff say scraping is not allowed.

GearScore (`forever/gearScore.ts`) is TacoTip's Forever formula
([gearscore.lua](https://github.com/ssdeanx/TacoTip-Gearscore-TBC)), including
its hunter weighting (ranged up, melee down) and the halving of a two-hander
worn with an off hand. Garretz comes to item level 63 and GearScore 818.
Compared in game on 2026-12-24: Ceases Cease matches (774). The hunter Milvus
Marckx is 745 here and 744 in the addon, not explained: rounding each weapon
down after the hunter weighting would give 744, but the addon's published code
doesn't do that. The formula for item level 100 and up
is left out, and the colour tiers are 200 points wide; both are `SEASON-CONFIG`.

## The gear section

Added 2026-12-24 from the [character page spike](https://claude.ai/artifact/CwvhtYPwvU8CLqJYKbtgd7)
(private). `ForeverGear` shows the character in the middle of their items, as
the game's character panel does, with a list as the other view.

- **Render.** `main-raw` from `/character-media`: a 1600x1200 transparent
  canvas. Over nine characters the feet are near y 980 and the tallest helm
  reaches y 300; the scale in `ForeverGear.module.css` is set from that.
- **Tooltips** need no extra request: `/equipment` has every line, already
  worded. The GearScore in one is the item's own, before the hunter and
  two-hander weighting, so the scores don't always add up to the total.
- **Shirt and tabard** are in `gear.cosmetics`, outside every count.
- **Stats** come from `/statistics`. The offence shown depends on the class
  (melee, ranged, spell, or melee and spell for hybrids). `off_hand_dps` is
  left out: Blizzard fills it in for two-handers too. The character page is
  1168px wide to fit the column; the search page keeps the retail width.
- **One query.** Every section comes from the same snapshot, so splitting the
  page's query would save nothing. `queryLimits.ts` in the backend guards
  against abuse by counting lookups, not by keeping this query small.
- **Not built yet** from the spike: the raid logs. They come from another
  service, so they should be their own query with their own cache time.

## The diff

**New** — the backend module, migration, GraphQL types and frontend routes
listed under "Forever's own".

**Changed in shared code** — `resolveItemIcons` takes a namespace; the purge
job covers `forever_snapshots`; the header gains the Retail / Forever switch.

**Not reused** — the retail profile, gear and progression mappers;
`characterProfile.service.ts`; the directory, sitemap and suggestions;
Raider.IO and WarcraftLogs. Also dropped from the Forever page: M+ season
picker, raid/partition pickers, Raider.IO colour scale, spec-meta, the alts
panel, the rankings panel (until WCL).

## Deliberately not doing

- **Directory, autocomplete, sitemap for Forever.** The crawl that seeds them
  has no Forever equivalent, and a sitemap of only looked-up characters is
  not worth it. Lookups are typed; the "recently viewed" strip is local
  history. Forever has its own tables, so nothing reaches the retail ones.
- **WCL parses.** Forever has a WarcraftLogs site; the rankings panel waits for
  our API key to be opted in (see the table at the top).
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
- **Rulesets.** The profile carries one (PvP / Normal / RP); show it as a
  label if it is cheap, never key on it — names are unique per region.

## Known design debt

**Quality colours as text.** `WOW_QUALITY_COLORS` (`packages/ui/src/colors.ts`)
keep the in-game values: `#0070dd` (rare) is 4.0:1 and `#a335ee` (epic) 3.95:1
on `#080e1c`. That is enough for retail, where they are only tile borders and
the item-level badge's background, never text: a border needs 3:1. PR #157
therefore keeps them and only fixes the badge's text colour (white or dark,
whichever contrasts more), which was failing on poor and legendary items. An
earlier version of #157 lightened rare and epic to `#4aa3ff` and `#c08bff`;
that was dropped.

The Forever gear grid is different: `ForeverGearGrid` in PR #158 sets the
**item name** in the quality colour, at 14px, so rare and epic names sit at
about 4:1, under the 4.5:1 body text needs. Before #158 merges, either give
the name text lighter rare and epic shades (the mockups' `#4aa3ff` and
`#c08bff` pass at 7.3:1 and 7.7:1) or set the names in the normal text colour
and keep the quality colour on the icon border, as retail does. Not decided
yet.

The M+ rating numbers (roster, character header, companion) are text in
Raider.IO's colours, which run through the same rare and epic values, so they
are also about 4:1. That is a separate retail fix.

**Canvas vs PR #158.** The canvas was brought to the phase 1 scope on
2026-12-19: enchant counts agree between the header, the Enchants tile and the
gear grid, there is no wrong-enchant flag and no Rankings panel. It still
differs from what was built in two ways. It counts 10 enchantable slots
("8 of 10"); #158 counts up to 11, depending on what is in the off hand and
ranged slots. Its gear rows show an item level ("i78"), which #158 left out;
the rows have it since 2026-12-23.

## Phase 1, in order

1. ~~Finish step 0~~ — done 2026-12-19. What is left on its "Still to
   verify" list does not block the character page. It only limits the raids
   panel and the MC/BWL attunement checks.
2. Retail fixes that stand on their own: the item-level badge's text colour
   and the `guild.realm` guard — PR #157, about to merge.
3. ~~The isolation work~~ — dropped with the reserved realm (PR #156 closed).
4. The Forever module and character page: migration, `ForeverService`,
   mappers, `foreverCharacter` query, `/forever` routes — gear + enchants +
   raids + professions + build summary, with the not-found copy for privacy
   and level-10. Built in PR #158, not merged. Before it merges:
   - rebase onto `main` after #157 and run codegen again (both change the
     generated GraphQL files);
   - fix the item-name contrast (see "Known design debt");
   - run it once with real Blizzard credentials against a character that
     exists, one that does not, and one with the privacy setting off. So
     far it has only been tested against the step 0 samples and a mock
     server.
5. The cap table and attunement checks, if people are looking characters up.
   PR #158 already has both checks, with tests, switched off until their
   config is filled in: `FOREVER_CAPS` is empty and the target raid's
   `attunementQuestIds` is empty. Filling them needs the Forever hit and
   defence caps per class, the MC / BWL attunement quest ids, and the kill
   statistics for Forever's own raids (see "Still to verify").
