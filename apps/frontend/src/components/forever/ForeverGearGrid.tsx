import { getQualityColor } from "@repo/ui";
import type { ForeverCharacterData, ForeverGearItemData } from "../../queries/forever-character";
import { slotLabel } from "./foreverName";
import { DIM, MUTED, qualityTextColor, WARN } from "./colors";
import classes from "./Forever.module.css";

function enchantState(item: ForeverGearItemData): { mark: string; text: string; color: string } {
  if (item.enchant) return { mark: "✓", text: item.enchant, color: DIM };
  if (item.enchantable) return { mark: "!", text: "Not enchanted", color: WARN };
  return { mark: "–", text: "No enchant slot", color: MUTED };
}

const GearRow: React.FC<{ item: ForeverGearItemData }> = ({ item }) => {
  const border = getQualityColor(item.quality);
  const state = enchantState(item);
  return (
    <div className={classes.gearItem}>
      {item.iconUrl ? (
        <img className={classes.gearIcon} src={item.iconUrl} alt="" loading="lazy" style={{ borderColor: border }} />
      ) : (
        <div className={classes.gearIcon} aria-hidden="true" style={{ borderColor: border }} />
      )}
      <div className={classes.gearText}>
        <p className={classes.gearSlot}>
          {slotLabel(item.slot)}{" "}
          {item.itemLevel != null && <span className={classes.gearLevel}>Item level {item.itemLevel}</span>}
        </p>
        <p className={classes.gearName} style={{ color: qualityTextColor(item.quality) }} title={item.name}>
          {item.name}
        </p>
        <p className={classes.gearEnchant} style={{ color: state.color }} title={state.text}>
          <span aria-hidden="true">{state.mark}</span>
          <span>{state.text}</span>
        </p>
      </div>
    </div>
  );
};

export const ForeverGearGrid: React.FC<{ gear: ForeverCharacterData["gear"] }> = ({ gear }) => (
  <section className={classes.gearColumn} aria-labelledby="forever-gear">
    <h2 id="forever-gear" className={classes.sectionTitle}>
      Equipment
      {gear && (
        <span className={classes.sectionMeta}>
          {gear.filledSlots} of {gear.totalSlots} slots filled · {gear.enchantedSlots} of {gear.enchantableSlots}{" "}
          enchanted
        </span>
      )}
    </h2>
    {gear ? (
      <>
        <div className={classes.gearGrid}>
          {gear.items.map((item) => (
            <GearRow key={item.slot} item={item} />
          ))}
        </div>
        {gear.tierSets.length > 0 && (
          <p className={classes.fine} style={{ marginTop: 12 }}>
            {gear.tierSets.map((s) => `${s.name} · ${s.equippedCount} equipped`).join("   ")}
          </p>
        )}
      </>
    ) : (
      <p className={classes.fine}>Blizzard didn't return this character's equipment. Try again in a minute.</p>
    )}
  </section>
);
