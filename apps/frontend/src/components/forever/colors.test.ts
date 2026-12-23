import { getQualityColor, WOW_QUALITY_COLORS } from "@repo/ui";
import { describe, expect, it } from "vitest";
import { qualityTextColor } from "./colors";

type Rgb = [number, number, number];

const hex = (color: string): Rgb => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as Rgb;

const over = (ground: Rgb, layer: Rgb, alpha: number): Rgb =>
  ground.map((c, i) => layer[i]! * alpha + c * (1 - alpha)) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** The lightest a gear row can get: every glow in Page.module.css's .appBg and
 *  Forever.module.css's .glow at its peak, then the top edge of .card. The
 *  peaks don't really overlap, so the page is always darker than this. */
const LIGHTEST_ROW = (
  [
    [[122, 110, 192], 0.07],
    [[58, 86, 140], 0.12],
    [[139, 127, 212], 0.1],
    [[20, 38, 72], 0.75],
    [[90, 70, 40], 0.24],
    [[18, 30, 54], 0.55],
  ] as [Rgb, number][]
).reduce((ground, [layer, alpha]) => over(ground, layer, alpha), hex("#07101f"));

describe("qualityTextColor", () => {
  it.each([...Object.keys(WOW_QUALITY_COLORS), "UNKNOWN"])("reads at 4.5:1 or better on a gear row: %s", (quality) => {
    expect(contrast(hex(qualityTextColor(quality)), LIGHTEST_ROW)).toBeGreaterThanOrEqual(4.5);
  });

  it("only lightens rare and epic", () => {
    const changed = Object.keys(WOW_QUALITY_COLORS).filter((q) => qualityTextColor(q) !== getQualityColor(q));
    expect(changed).toEqual(["RARE", "EPIC"]);
  });
});
