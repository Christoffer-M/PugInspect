import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MantineProvider } from "@mantine/core";
import type { ForeverCharacterData, ForeverGearItemData } from "../../queries/forever-character";
import { ForeverGear } from "./ForeverGear";
import { ItemTooltip } from "./ItemTooltip";

const item = (slot: string, over: Partial<ForeverGearItemData> = {}): ForeverGearItemData => ({
  slot,
  name: `Test ${slot}`,
  quality: "EPIC",
  itemLevel: 60,
  enchantable: false,
  gearScore: 50,
  tooltip: { weapon: [], stats: [], effects: [], setBonuses: [] },
  ...over,
});

const render = (node: React.ReactNode) => renderToStaticMarkup(<MantineProvider>{node}</MantineProvider>);

const page = (gear: Partial<NonNullable<ForeverCharacterData["gear"]>> | null) => {
  const items = gear?.items ?? [];
  const character = {
    name: "Rhenna",
    surname: "Thornvale",
    gear: gear && { items, cosmetics: [], twoHanded: false, enchantableSlots: 0, enchantedSlots: 0, ...gear },
  } as unknown as ForeverCharacterData;
  return render(<ForeverGear character={character} />);
};

describe("ForeverGear", () => {
  it("names an item, its level and a missing enchant for screen readers", () => {
    expect(page({ items: [item("HEAD", { enchantable: true })] })).toContain(
      'aria-label="Head: Test HEAD, item level 60, not enchanted"',
    );
  });

  it("names every empty slot", () => {
    const html = page({ items: [item("HEAD")] });
    expect(html).toMatch(/Trinket 1<\/span><span[^>]*>Empty/);
    expect(html).toMatch(/Off hand<\/span><span[^>]*>Empty/);
  });

  it("doesn't call the off hand empty next to a two-hander", () => {
    expect(page({ items: [item("MAIN_HAND")], twoHanded: true })).not.toContain("Off hand");
  });

  it("says so when Blizzard sent no gear or no render", () => {
    expect(page(null)).toContain("return this character&#x27;s equipment");
    expect(page({ items: [] })).toContain("drawn this character yet");
  });
});

describe("ItemTooltip", () => {
  it("shows the lines it has and leaves out the rest", () => {
    const tooltip = { weapon: ["63 - 119 Damage"], stats: ["+8 Stamina"], effects: [], setBonuses: [], set: "Valor (2/8)" };
    const html = render(<ItemTooltip item={item("MAIN_HAND", { enchant: "Crusader", tooltip })} />);
    for (const line of ["Item Level 60", "63 - 119 Damage", "+8 Stamina", "Enchanted: Crusader", "Valor (2/8)", "GearScore"]) {
      expect(html).toContain(line);
    }
    expect(html).not.toContain("Not enchanted");
    expect(html).not.toContain("Transmogrified");
  });

  it("flags a missing enchant, and has no level or score to show when unknown", () => {
    const html = render(<ItemTooltip item={item("LEGS", { enchantable: true, itemLevel: null, gearScore: null })} />);
    expect(html).toContain("Not enchanted");
    expect(html).not.toContain("Item Level");
    expect(html).not.toContain("GearScore");
  });
});
