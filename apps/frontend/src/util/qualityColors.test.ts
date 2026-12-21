import { describe, expect, it } from "vitest";
import {
  WOW_QUALITY_COLORS,
  contrastRatio,
  getTextColorOn,
  theme,
} from "@repo/ui";

// The darkest surfaces the gear tiles sit on: the page body (globals.css) and
// the navy the cards are drawn over (theme dark[7]).
const BACKGROUNDS = {
  body: "#060b16",
  navy: theme.colors?.dark?.[7] ?? "#080e1c",
};
// WCAG 2.x AA: 4.5:1 for body-size text, 3:1 for non-text UI (1.4.11).
const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

describe("WOW_QUALITY_COLORS contrast", () => {
  // The quality colors are the game's own and are not text on the page: the
  // gear tile uses them as its border ring, a non-text element.
  const rows = Object.entries(WOW_QUALITY_COLORS).flatMap(([quality, color]) =>
    Object.entries(BACKGROUNDS).map(([bg, bgColor]) => ({
      quality,
      color,
      bg,
      bgColor,
    })),
  );

  it.each(rows)(
    "$quality ($color) tile border reaches 3:1 on $bg",
    ({ color, bgColor }) => {
      expect(contrastRatio(color, bgColor)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    },
  );

  // The item-level badge puts text on the quality color itself.
  it.each(Object.entries(WOW_QUALITY_COLORS))(
    "badge text on %s (%s) reaches 4.5:1",
    (_q, color) => {
      expect(
        contrastRatio(getTextColorOn(color), color),
      ).toBeGreaterThanOrEqual(AA_TEXT);
    },
  );
});

describe("contrastRatio", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBe(1);
    expect(contrastRatio("#a335ee", "#080e1c")).toBeCloseTo(3.95, 2);
  });
});

describe("getTextColorOn", () => {
  it("puts white on the dark qualities and dark text on the light ones", () => {
    expect(getTextColorOn(WOW_QUALITY_COLORS.RARE!)).toBe("#ffffff");
    expect(getTextColorOn(WOW_QUALITY_COLORS.EPIC!)).toBe("#ffffff");
    expect(getTextColorOn(WOW_QUALITY_COLORS.LEGENDARY!)).toBe("#060b16");
    expect(getTextColorOn(WOW_QUALITY_COLORS.POOR!)).toBe("#060b16");
  });
});
