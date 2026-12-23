import { describe, expect, it } from "vitest";
import { gearScoreTier } from "./colors";
import { headerStats } from "./headerStats";

const gear = (over = {}) => ({ itemLevel: 63, gearScore: 818, itemLevelCount: 17, filledSlots: 17, ...over });

describe("headerStats", () => {
  it("shows both numbers plainly when every item's level is known", () => {
    const { itemLevel, gearScore } = headerStats(gear({ itemLevel: 63.9 }));
    expect(itemLevel).toMatchObject({ value: "63", note: "17 items, average" });
    expect(gearScore).toMatchObject({ value: "818", note: "Epic tier" });
  });

  it("marks them approximate when some are missing", () => {
    const { itemLevel, gearScore } = headerStats(gear({ itemLevel: 64.1, gearScore: 739, itemLevelCount: 15 }));
    expect(itemLevel).toMatchObject({ value: "~64", note: "15 of 17 items" });
    expect(gearScore).toMatchObject({ value: "739+", note: "at least" });
  });

  it("has no number to show without levels or gear", () => {
    for (const g of [null, gear({ itemLevel: null, gearScore: null, itemLevelCount: 0 })]) {
      expect(headerStats(g).itemLevel).toMatchObject({ value: "–", note: "not available" });
      expect(headerStats(g).gearScore.value).toBe("–");
    }
  });
});

describe("gearScoreTier", () => {
  it.each([
    [1, "Trash"], [200, "Trash"], [201, "Common"], [800, "Superior"], [801, "Epic"], [1400, "Artifact"], [9999, "Artifact"],
  ])("%i is %s", (score, label) => {
    expect(gearScoreTier(score).label).toBe(label);
  });
});
