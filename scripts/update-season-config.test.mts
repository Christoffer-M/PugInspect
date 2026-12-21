/** Run with `node --test scripts/`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchWclEncounters, renderForeverConfig, type WclZone } from "./update-season-config.mts";

// WarcraftLogs files Midnight's two one-boss event raids as extra encounters of
// the current tier's zone instead of giving each its own.
const ZONES: WclZone[] = [
  {
    id: 53,
    name: "The Venomous Abyss",
    expansion: { name: "Midnight" },
    encounters: [
      { id: 3501, name: "Nek'zali the Soulcoiler" },
      { id: 3502, name: "Ula'tek" },
      { id: 3511, name: "Nymrissa Wavecaller" },
      { id: 3513, name: "Kith'ix" },
    ],
  },
  {
    id: 44,
    name: "Manaforge Omega",
    expansion: { name: "The War Within" },
    encounters: [
      { id: 3129, name: "Plexus Sentinel" },
      // WCL carries the full title where Raider.IO says just "Dimensius".
      { id: 3135, name: "Dimensius, the All-Devouring" },
    ],
  },
];

test("a one-boss raid resolves to the tier's zone and its own encounter", () => {
  assert.deepEqual(matchWclEncounters(["Kith'ix"], "Midnight", ZONES), {
    zoneId: 53,
    encounterIds: [3513],
  });
});

test("the tier raid gets only its own encounters, not the whole zone", () => {
  assert.deepEqual(
    matchWclEncounters(["Nek'zali the Soulcoiler", "Ula'tek"], "Midnight", ZONES),
    { zoneId: 53, encounterIds: [3501, 3502] }
  );
});

test("matching ignores case and punctuation spelling", () => {
  // norm() lowercases and turns runs of punctuation into a single separator,
  // so the apostrophe has to be there on both sides — it separates, it is not
  // stripped. "Nekzali" would NOT match "Nek'zali".
  assert.deepEqual(matchWclEncounters(["NEK'ZALI  THE SOULCOILER"], "Midnight", ZONES), {
    zoneId: 53,
    encounterIds: [3501],
  });
});

test("a renamed Awakened re-run matches nothing, so it is dropped", () => {
  assert.equal(
    matchWclEncounters(["Awakened Kith'ix", "Echo of Ula'tek"], "Midnight", ZONES),
    undefined
  );
});

test("a zone from another expansion is never matched", () => {
  assert.equal(matchWclEncounters(["Plexus Sentinel"], "Midnight", ZONES), undefined);
});

test("a short Raider.IO name matches WCL's titled encounter", () => {
  assert.deepEqual(
    matchWclEncounters(["Plexus Sentinel", "Dimensius"], "The War Within", ZONES),
    { zoneId: 44, encounterIds: [3129, 3135] }
  );
});

test("an ambiguous short name is left out rather than guessed", () => {
  const zones: WclZone[] = [
    {
      id: 1,
      name: "Ambiguous",
      expansion: { name: "Midnight" },
      encounters: [
        { id: 10, name: "Sszorak, the Elder" },
        { id: 11, name: "Sszorak, the Younger" },
      ],
    },
  ];
  assert.equal(matchWclEncounters(["Sszorak"], "Midnight", zones), undefined);
});

test("a Mythic+ season zone is never matched, even on a name collision", () => {
  const zones: WclZone[] = [
    {
      id: 55,
      name: "Mythic+ Season 2",
      expansion: { name: "Midnight" },
      encounters: [{ id: 900, name: "Ara-Kara, City of Echoes" }],
    },
  ];
  // The dungeon's name starts with the raid boss's, so without the zone-kind
  // check this raid would be published pointing at the M+ season.
  assert.equal(matchWclEncounters(["Ara-Kara"], "Midnight", zones), undefined);
});

const FOREVER_INPUT = {
  maxLevel: 60,
  professionCap: 300,
  enchantableSlots: ["BACK"],
  raids: [
    {
      slug: "onyxias-lair",
      name: "Onyxia's Lair",
      achievementIds: [684],
      bosses: [{ name: "Onyxia", statisticId: 1098 }],
      attunementQuestIds: [],
    },
  ],
  targetRaid: "onyxias-lair",
  caps: [],
};

test("renderForeverConfig emits the hand-maintained Forever inputs", () => {
  const out = renderForeverConfig(FOREVER_INPUT);
  assert.match(out, /export const FOREVER_TARGET_RAID = "onyxias-lair";/);
  assert.match(out, /"achievementIds"/);
  assert.match(out, /"statisticId": 1098/);
  assert.match(out, /SEASON-CONFIG:/);
});

test("renderForeverConfig rejects a target raid that is not in the list", () => {
  assert.throws(() => renderForeverConfig({ ...FOREVER_INPUT, targetRaid: "riverglades" }), /not a FOREVER_RAIDS slug/);
});

test("renderForeverConfig rejects a statistic id credited to two bosses", () => {
  const raid = FOREVER_INPUT.raids[0]!;
  assert.throws(
    () =>
      renderForeverConfig({
        ...FOREVER_INPUT,
        raids: [raid, { ...raid, slug: "copy", bosses: [{ name: "Again", statisticId: 1098 }] }],
      }),
    /used twice/
  );
});

test("renderForeverConfig rejects a criterion credited to two bosses", () => {
  const raid = { slug: "deeps", name: "Deeps", achievementIds: [1], attunementQuestIds: [], bosses: [
    { name: "A", criteriaIds: [10, 11] },
    { name: "B", criteriaIds: [11] },
  ] };
  assert.throws(() => renderForeverConfig({ ...FOREVER_INPUT, raids: [...FOREVER_INPUT.raids, raid] }), /criterion 11 is used twice/);
});

test("renderForeverConfig rejects a boss with nothing to read", () => {
  const raid = { slug: "deeps", name: "Deeps", achievementIds: [1], attunementQuestIds: [], bosses: [{ name: "A" }] };
  assert.throws(() => renderForeverConfig({ ...FOREVER_INPUT, raids: [...FOREVER_INPUT.raids, raid] }), /neither a statisticId nor criteriaIds/);
});
