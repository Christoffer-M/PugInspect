# Agent Instructions

## Seasonal / expansion config changes

Game knowledge that no API exposes (enchantable slots, max level, raid tiers,
M+ seasons, dungeon pools) is hardcoded behind `SEASON-CONFIG:` comment tags.

When making any seasonal config change:

1. `grep -rn "SEASON-CONFIG" apps/ scripts/ packages/` to find **all** sites —
   several constants travel together (e.g. `DEFAULT_RAID` exists in both
   frontend and backend).
2. Tag any new season-dependent constant with a `SEASON-CONFIG:` comment so the
   grep stays complete.

Everything else is generated: `scripts/season-config.mts` holds every
hand-maintained input (expansions, max level, enchantable slots, tier seed) and
documents what each one gates. Edit it, run `pnpm season:update`, review the
diff — and read the WARNING lines, not just the diff.
