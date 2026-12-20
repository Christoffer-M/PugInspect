# WoW: Forever API fixtures

Trimmed live Blizzard API responses (EU, `profile-forever-eu`, `locale=en_US`),
fetched 2026-12-19 for the design doc's step 0 (`docs/FOREVER_SUPPORT.md` and
`docs/forever-api-samples/` on the Forever design branch). Copied here so the
mapper and service tests run on real shapes without network access.

The character is the EU level-60 warrior `garretz-garretz`. Arrays are cut to a
few entries. `equipment.json`'s `FEET` and `SHOULDER` items come from another
level-60 character (the test character had no enchants).

| File | Request |
| --- | --- |
| `character-profile.json` | `/profile/wow/character/{first}-{surname}` |
| `equipment.json` | `…/equipment` |
| `character-media.json` | `…/character-media` |
| `statistics.json` | `…/statistics` |
| `achievements-statistics.json` | `…/achievements/statistics` |
| `specializations.json` | `…/specializations` |
| `professions.json` | `…/professions` |
| `quests-completed.json` | `…/quests/completed` |
| `error-404.json` | unknown character (404) |
