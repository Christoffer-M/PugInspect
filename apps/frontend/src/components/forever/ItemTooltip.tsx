import type { ForeverGearItemData } from "../../queries/forever-character";
import { qualityTextColor } from "./colors";
import { isBare } from "./gearLayout";
import classes from "./ForeverGear.module.css";

const Lines: React.FC<{ of: string[]; className?: string }> = ({ of, className }) =>
  of.map((line, i) => (
    <div key={i} className={className}>
      {line}
    </div>
  ));

/** The in-game item tooltip, plus the item's GearScore. */
export const ItemTooltip: React.FC<{ item: ForeverGearItemData }> = ({ item }) => {
  const t = item.tooltip;
  return (
    <>
      <div className={classes.tipName} style={{ color: qualityTextColor(item.quality) }}>
        {item.name}
      </div>
      {item.itemLevel != null && <div className={classes.tipYellow}>Item Level {item.itemLevel}</div>}
      {t.transmog && <div className={classes.tipTransmog}>Transmogrified to: {t.transmog}</div>}
      {t.binding && <div>{t.binding}</div>}
      <div className={classes.tipSplit}>
        <span>{t.inventoryType}</span>
        <span>{t.subclass}</span>
      </div>
      <Lines of={t.weapon} />
      {t.armor && <div>{t.armor}</div>}
      <Lines of={t.stats} />
      {item.enchant && <div className={classes.good}>Enchanted: {item.enchant}</div>}
      {isBare(item) && <div className={classes.warn}>Not enchanted</div>}
      {t.durability && <div>{t.durability}</div>}
      {t.requiredLevel && <div>{t.requiredLevel}</div>}
      <Lines of={t.effects} className={classes.good} />
      {t.set && <div className={classes.tipSet}>{t.set}</div>}
      <Lines of={t.setBonuses} className={classes.good} />
      {item.gearScore != null && (
        <div className={classes.tipScore}>
          <span>GearScore</span>
          <b>{item.gearScore}</b>
        </div>
      )}
    </>
  );
};
