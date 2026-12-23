import { describe, expect, it } from "vitest";
import { gearScoreTier } from "./colors";
import { gapsTip, gearScoreTip, headerStats } from "./headerStats";

const gear = (over = {}) => ({ itemLevel: 63, gearScore: 818, itemLevelCount: 17, filledSlots: 17, ...over });

describe("headerStats", () => {
  it("shows both numbers plainly when every item's level is known", () => {
    const { itemLevel, gearScore } = headerStats(gear({ itemLevel: 62.56 }));
    expect(itemLevel).toMatchObject({ value: "63" });
    expect(gearScore).toEqual({ value: "818", color: gearScoreTier(818).color });
  });

  it("marks them approximate when some are missing", () => {
    const { itemLevel, gearScore } = headerStats(gear({ itemLevel: 64.1, gearScore: 739, itemLevelCount: 15 }));
    expect(itemLevel).toMatchObject({ value: "~64" });
    expect(gearScore).toMatchObject({ value: "739+" });
  });

  it("has no number to show without levels or gear", () => {
    for (const g of [null, gear({ itemLevel: null, gearScore: null, itemLevelCount: 0 })]) {
      expect(headerStats(g).itemLevel).toMatchObject({ value: "–" });
      expect(headerStats(g).gearScore.value).toBe("–");
    }
  });
});

describe("tooltips", () => {
  it("mentions the hunter weighting only to hunters", () => {
    expect(gearScoreTip(gear(), "Hunter")).toContain("ranged weapon counts for more");
    expect(gearScoreTip(gear(), "Rogue")).not.toContain("ranged");
  });

  it("says when GearScore is a minimum", () => {
    expect(gearScoreTip(gear({ itemLevelCount: 15 }), "Rogue")).toContain("Only 15 of 17 items");
    expect(gearScoreTip(gear(), "Rogue")).not.toContain("Only");
    expect(gearScoreTip(null, null)).not.toContain("Only");
  });

  it("explains an orange 0 only below the level cap", () => {
    expect(gapsTip(47, 60)).toContain("until level 60");
    expect(gapsTip(60, 60)).not.toContain("until level");
  });
});

describe("gearScoreTier", () => {
  it.each([
    [1, "Trash"], [200, "Trash"], [201, "Common"], [800, "Superior"], [801, "Epic"], [1400, "Artifact"], [9999, "Artifact"],
  ])("%i is %s", (score, label) => {
    expect(gearScoreTier(score).label).toBe(label);
  });
});
