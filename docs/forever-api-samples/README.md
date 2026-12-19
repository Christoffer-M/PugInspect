# WoW: Forever API samples

Trimmed live responses from the Blizzard API, fetched on 2026-12-19 with our
own client credentials (client-credentials token from `oauth.battle.net/token`),
`locale=en_US`. They are here to write types and mappers from. The findings
live in [`../FOREVER_SUPPORT.md`](../FOREVER_SUPPORT.md) under "Verified on
2026-12-19".

The test character is the EU level-60 warrior `garretz-garretz`. It is public
in guild rosters, and its name is kept. Every other character is anonymised.
Arrays are cut to a few entries. Nothing else was edited, apart from these
three changes:

- `equipment.json`: the test character had no enchants, so the `FEET` and
  `SHOULDER` items come from another level-60 character (a hunter). Item data
  only.
- `encounters.json` / `encounters-dungeons.json` were fetched for a
  level-40 character and relabelled to the test character. The shape is the
  same for every character we tried.
- `character-profile.json`: `last_login_timestamp` rounded.

| File | Request | Status |
| --- | --- | --- |
| `character-profile.json` | `/profile/wow/character/{name}-{surname}?namespace=profile-forever-eu` | 200 |
| `equipment.json` | `…/equipment` | 200 |
| `character-media.json` | `…/character-media` | 200 |
| `encounters.json` | `…/encounters` | 200 |
| `encounters-raids.json` | `…/encounters/raids` | 200, **no `expansions` key** |
| `encounters-dungeons.json` | `…/encounters/dungeons` | 200, `_links` only |
| `statistics.json` | `…/statistics` | 200 |
| `specializations.json` | `…/specializations` | 200 |
| `professions.json` | `…/professions` | 200 |
| `quests-completed.json` | `…/quests/completed` | 200 (1078 quests, trimmed) |
| `mythic-keystone-profile.json` | `…/mythic-keystone-profile` | 200, `current_period` only |
| `achievements.json` | `…/achievements` | 200 |
| `achievements-statistics.json` | `…/achievements/statistics` | 200 (Boss Kills kept) |
| `error-404.json` | unknown character | 404 |
| `guild.json` | `/data/wow/guild/{slug}?namespace=profile-forever-eu` | 200 |
| `guild-roster.json` | `/data/wow/guild/{slug}/roster` | 200 |
| `ruleset-index.json` | `/data/wow/ruleset/index?namespace=dynamic-forever-eu` | 200 |
| `ruleset.json` | `/data/wow/ruleset/15` | 200 |
| `item-media.json` | `/data/wow/media/item/{id}?namespace=static-forever-eu` | 200 |
| `journal-instance-index.json` | `/data/wow/journal-instance/index?namespace=static-forever-eu` | 200, empty |

Also probed, with no sample kept:

- 404: `hunter-pets` (for a non-hunter), `/data/wow/realm/index`,
  `/data/wow/connected-realm/index`, `/data/wow/pvp-season/index`,
  `/data/wow/mythic-keystone/season/index`, and `/data/wow/item/{id}` in both
  `static-forever-eu` and the pinned `static-1.60.1_70399-forever-eu`.
- 200: `pvp-summary` (`honorable_kills`, `pvp_rank`), `titles`,
  `reputations`, `appearance`, `status` (`id`, `is_valid`), and
  `/data/wow/achievement-category/index`.
- US: the same character endpoints and `ruleset/index` with
  `profile|dynamic-forever-us`. The shapes match EU.

Re-run: get a token, then
`curl -H "Authorization: Bearer $TOKEN" "https://eu.api.blizzard.com/profile/wow/character/garretz-garretz/equipment?namespace=profile-forever-eu&locale=en_US"`.
