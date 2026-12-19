import { describe, expect, it } from "vitest";
import {
  WOW_QUALITY_COLORS,
  contrastRatio,
  getTextColorOn,
  theme,
} from "@repo/ui";

// The darkest surfaces item-quality colors sit on: the page body (globals.css)
// and the navy the cards are drawn over (theme dark[7]).
const BACKGROUNDS = {
  body: "#060b16",
  navy: theme.colors?.dark?.[7] ?? "#080e1c",
};
// WCAG AA for body-size text.
const AA = 4.5;

describe("WOW_QUALITY_COLORS contrast", () => {
  const rows = Object.entries(WOW_QUALITY_COLORS).flatMap(([quality, color]) =>
    Object.entries(BACKGROUNDS).map(([bg, bgColor]) => ({
      quality,
      color,
      bg,
      bgColor,
    })),
  );

  it.each(rows)("$quality ($color) reaches AA on $bg", ({ color, bgColor }) => {
    expect(contrastRatio(color, bgColor)).toBeGreaterThanOrEqual(AA);
  });

  // The gear tile's item-level badge puts text on the quality color itself.
  it.each(Object.entries(WOW_QUALITY_COLORS))(
    "badge text on %s (%s) reaches AA",
    (_q, color) => {
      expect(
        contrastRatio(getTextColorOn(color), color),
      ).toBeGreaterThanOrEqual(AA);
    },
  );
});

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBe(1);
    // The original EPIC color, the reason this test exists.
    expect(contrastRatio("#a335ee", "#080e1c")).toBeCloseTo(3.95, 2);
  });
});
