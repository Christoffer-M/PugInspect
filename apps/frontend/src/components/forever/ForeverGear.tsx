import { useId, useReducer, useState } from "react";
import { Popover, type FloatingPosition } from "@mantine/core";
import { useMediaQuery, useWindowEvent } from "@mantine/hooks";
import { getQualityColor } from "@repo/ui";
import type { ForeverCharacterData, ForeverGearItemData } from "../../queries/forever-character";
import { qualityTextColor } from "./colors";
import { slotLabel } from "./foreverName";
import { isBare, isCosmetic, LEFT_SLOTS, RIGHT_SLOTS, weakestSlots, weaponSlots, wornSets } from "./gearLayout";
import { ItemTooltip } from "./ItemTooltip";
import { StatsColumn } from "./StatsColumn";
import { NO_TIP, openSlot, tipReducer, type TipAction, type TipState } from "./tipState";
import shared from "./Forever.module.css";
import classes from "./ForeverGear.module.css";

type GearData = NonNullable<ForeverCharacterData["gear"]>;

type Tip = { state: TipState; dispatch: React.Dispatch<TipAction> };

function useTip(): Tip {
  const [state, dispatch] = useReducer(tipReducer, NO_TIP);
  // On the window: a tooltip opened by the mouse has no focused element.
  useWindowEvent("keydown", (e) => {
    if (e.key === "Escape") dispatch({ type: "close" });
  });
  return { state, dispatch };
}

function itemLabel(item: ForeverGearItemData): string {
  const parts = [`${slotLabel(item.slot)}: ${item.name}`];
  if (item.itemLevel != null) parts.push(`item level ${item.itemLevel}`);
  if (item.enchant) parts.push(`enchanted: ${item.enchant}`);
  if (isBare(item)) parts.push("not enchanted");
  return parts.join(", ");
}

const ItemIcon: React.FC<{ item: ForeverGearItemData; badge?: boolean }> = ({ item, badge }) => {
  const borderColor = getQualityColor(item.quality);
  return (
    <span className={classes.iconBox}>
      {item.iconUrl ? (
        <img className={classes.icon} src={item.iconUrl} alt="" loading="lazy" style={{ borderColor }} />
      ) : (
        <span className={classes.icon} style={{ borderColor }} />
      )}
      {badge && item.itemLevel != null && (
        <span className={`${classes.badge} ${isBare(item) ? classes.warn : ""}`}>{item.itemLevel}</span>
      )}
    </span>
  );
};

const Enchant: React.FC<{ item: ForeverGearItemData }> = ({ item }) => {
  if (item.enchant) return <span className={`${classes.enchant} ${classes.good}`}>{item.enchant}</span>;
  if (isBare(item)) return <span className={`${classes.enchant} ${classes.warn}`}>No enchant</span>;
  return null;
};

const TIP_WIDTH = 300;
const CURSOR_GAP = 16;

type CursorSpot = { position: FloatingPosition; offset: { mainAxis: number; crossAxis: number } };

/** Popover placement beside the mouse, measured from the button so that a
 *  pinned tooltip scrolls with its item. Null when neither side has room. */
function cursorSpot(e: React.PointerEvent<HTMLElement>): CursorSpot | null {
  const box = e.currentTarget.getBoundingClientRect();
  const crossAxis = e.clientY - box.top + CURSOR_GAP;
  if (e.clientX + CURSOR_GAP + TIP_WIDTH <= document.documentElement.clientWidth) {
    return { position: "right-start", offset: { mainAxis: e.clientX - box.right + CURSOR_GAP, crossAxis } };
  }
  if (e.clientX - CURSOR_GAP - TIP_WIDTH >= 0) {
    return { position: "left-start", offset: { mainAxis: box.left - e.clientX + CURSOR_GAP, crossAxis } };
  }
  return null;
}

/** A button carrying the item's tooltip. It follows the mouse, and sits beside
 *  the item for keyboard focus and taps. A click or tap keeps it open. */
const ItemButton: React.FC<{
  item: ForeverGearItemData;
  tip: Tip;
  position: FloatingPosition;
  className?: string;
  children: React.ReactNode;
}> = ({ item, tip, position, className, children }) => {
  const id = useId();
  const { state, dispatch } = tip;
  const open = openSlot(state) === item.slot;
  const pinned = state.pinned === item.slot;
  const [spot, setSpot] = useState<CursorSpot | null>(null);
  const followPointer = (e: React.PointerEvent<HTMLElement>) => {
    if (!pinned) setSpot(e.pointerType === "mouse" ? cursorSpot(e) : null);
  };
  return (
    <Popover
      opened={open}
      onChange={(next) => !next && dispatch({ type: "close" })}
      position={spot?.position ?? position}
      offset={spot?.offset ?? 12}
      // The spot already picks the side with room; only keep it on screen vertically.
      middlewares={spot ? { flip: false, shift: { limiter: undefined } } : undefined}
      width={TIP_WIDTH}
      withRoles={false}
      transitionProps={{ duration: 0 }}
      classNames={{ dropdown: `${classes.tip} ${pinned ? "" : classes.tipPassing}` }}
    >
      <Popover.Target>
        <button
          type="button"
          className={className}
          aria-label={itemLabel(item)}
          aria-describedby={open ? id : undefined}
          onClick={() => dispatch({ type: "toggle", slot: item.slot })}
          onMouseEnter={() => dispatch({ type: "hover", slot: item.slot })}
          onMouseLeave={() => dispatch({ type: "hover", slot: null })}
          onPointerEnter={followPointer}
          onPointerMove={followPointer}
          onFocus={(e) => {
            // Reached by keyboard: no cursor to follow.
            if (e.currentTarget.matches(":focus-visible")) setSpot(null);
            dispatch({ type: "focus", slot: item.slot });
          }}
          onBlur={() => dispatch({ type: "focus", slot: null })}
        >
          {children}
        </button>
      </Popover.Target>
      <Popover.Dropdown id={id} role="tooltip">
        <ItemTooltip item={item} />
      </Popover.Dropdown>
    </Popover>
  );
};

const Slot: React.FC<{
  slot: string;
  item: ForeverGearItemData | undefined;
  tip: Tip;
  side: "left" | "right" | "bottom";
  narrow: boolean;
}> = ({ slot, item, tip, side, narrow }) => {
  const className = `${classes.slot} ${side === "right" ? classes.slotRight : ""}`;
  // The side columns are icons only on a phone; the weapon row keeps its names.
  const textClass = `${classes.slotText} ${side === "bottom" ? "" : classes.wideOnly}`;
  if (!item) {
    return (
      <div className={className}>
        <span className={classes.iconBox}>
          <span className={`${classes.icon} ${classes.iconEmpty} ${isCosmetic(slot) ? "" : classes.iconMissing}`} />
        </span>
        <span className={textClass}>
          <span className={classes.emptyName}>{slotLabel(slot)}</span>
          <span className={`${classes.slotMeta} ${isCosmetic(slot) ? classes.quiet : classes.warn}`}>Empty</span>
        </span>
      </div>
    );
  }
  // Beside a phone's icon column there is no room for the tooltip.
  const position = side === "bottom" || narrow ? "top" : side === "left" ? "right-start" : "left-start";
  return (
    <ItemButton item={item} tip={tip} position={position} className={className}>
      <ItemIcon item={item} badge={side !== "bottom"} />
      <span className={textClass}>
        <span className={classes.name} style={{ color: qualityTextColor(item.quality) }}>
          {item.name}
        </span>
        <span className={classes.slotMeta}>
          {!isCosmetic(slot) && <span>{item.itemLevel ?? <span className={classes.quiet}>Level unknown</span>}</span>}
          <Enchant item={item} />
        </span>
      </span>
    </ItemButton>
  );
};

/** Blizzard's full-body render, or a silhouette until there is one. */
const CharacterRender: React.FC<{ url: string | null | undefined; name: string }> = ({ url, name }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (url && url !== failedUrl) {
    return (
      <div className={classes.model}>
        <img
          className={classes.modelImage}
          src={url}
          alt={`${name} in their current gear`}
          onError={() => setFailedUrl(url)}
        />
      </div>
    );
  }
  return (
    <div className={classes.noModel}>
      <svg viewBox="0 0 120 200" width="108" height="180" aria-hidden="true">
        <g fill="#1b2740">
          <circle cx="60" cy="24" r="17" />
          <path d="M30 54q30-14 60 0l12 58-13 4-9-38v42l8 74H66l-6-62-6 62H32l8-74V78l-9 38-13-4z" />
        </g>
      </svg>
      <p>Blizzard hasn't drawn this character yet. New characters can take several hours. The gear around it is current.</p>
    </div>
  );
};

const CharacterView: React.FC<{ gear: GearData; renderUrl: string | null | undefined; name: string }> = ({
  gear,
  renderUrl,
  name,
}) => {
  const tip = useTip();
  const narrow = useMediaQuery("(max-width: 760px)") ?? false;
  const bySlot = new Map([...gear.items, ...gear.cosmetics].map((i) => [i.slot, i]));
  const slots = (tokens: string[], side: "left" | "right" | "bottom") =>
    tokens.map((slot) => <Slot key={slot} slot={slot} item={bySlot.get(slot)} tip={tip} side={side} narrow={narrow} />);
  return (
    <div className={classes.stage}>
      <div className={classes.doll}>
        <div className={classes.column}>{slots(LEFT_SLOTS, "left")}</div>
        <CharacterRender url={renderUrl} name={name} />
        <div className={classes.column}>{slots(RIGHT_SLOTS, "right")}</div>
      </div>
      <div className={classes.weapons}>{slots(weaponSlots(gear), "bottom")}</div>
    </div>
  );
};

const ListView: React.FC<{ gear: GearData }> = ({ gear }) => {
  const tip = useTip();
  const bySlot = new Map(gear.items.map((i) => [i.slot, i]));
  const slots = [...LEFT_SLOTS, ...RIGHT_SLOTS, ...weaponSlots(gear)].filter((slot) => !isCosmetic(slot));
  return (
    <ul className={classes.list}>
      {slots.map((slot) => {
        const item = bySlot.get(slot);
        if (!item) {
          return (
            <li key={slot} className={classes.listRow}>
              <span className={`${classes.icon} ${classes.iconEmpty} ${classes.iconMissing}`} />
              <span className={classes.listText}>
                <span className={classes.warn}>Empty</span>
                <span className={classes.listSlot}>{slotLabel(slot)}</span>
              </span>
            </li>
          );
        }
        return (
          <li key={slot}>
            <ItemButton item={item} tip={tip} position="top" className={classes.listRow}>
              <ItemIcon item={item} />
              <span className={classes.listText}>
                <span className={classes.name} style={{ color: qualityTextColor(item.quality) }}>
                  {item.name}
                </span>
                <span className={classes.listSlot}>{slotLabel(slot)}</span>
              </span>
              <Enchant item={item} />
              <span className={classes.listLevel}>{item.itemLevel ?? "–"}</span>
            </ItemButton>
          </li>
        );
      })}
    </ul>
  );
};

const VIEWS = [
  { value: "character", label: "Character" },
  { value: "list", label: "List" },
] as const;

/** The character in their gear, as the game's character panel lays it out, or
 *  the gear slots as a list (no shirt or tabard). */
export const ForeverGear: React.FC<{ character: ForeverCharacterData }> = ({ character }) => {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("character");
  const { gear, build } = character;
  const bare = gear ? gear.enchantableSlots - gear.enchantedSlots : 0;
  const weakest = gear ? weakestSlots(gear.items) : [];

  return (
    <section className={classes.gear} aria-labelledby="forever-gear">
      <div className={classes.bar}>
        <h2 id="forever-gear" className={classes.title}>
          Gear
        </h2>
        {gear && gear.enchantableSlots > 0 && (
          <span className={`${classes.tag} ${bare > 0 ? classes.tagWarn : classes.good}`}>
            {bare > 0 ? `${bare} missing ${bare === 1 ? "enchant" : "enchants"}` : "Fully enchanted"}
          </span>
        )}
        {gear &&
          wornSets(gear.items).map((set) => (
            <span key={set} className={classes.tag}>
              {set}
            </span>
          ))}
        {build?.spec && (
          <span className={classes.build}>
            <b>{build.spec}</b> {build.trees.map((t) => t.points).join("/")}
          </span>
        )}
        {gear && (
          <div role="group" aria-label="Gear view" className={`${shared.segmented} ${classes.views}`}>
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                className={`${shared.segment} ${classes.view}`}
                aria-pressed={view === v.value}
                onClick={() => setView(v.value)}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className={classes.body}>
        {!gear ? (
          <p className={classes.unavailable}>
            Blizzard didn't return this character's equipment. Try again in a minute.
          </p>
        ) : view === "character" ? (
          <CharacterView gear={gear} renderUrl={character.renderUrl} name={`${character.name} ${character.surname}`} />
        ) : (
          <ListView gear={gear} />
        )}
        {character.stats && <StatsColumn stats={character.stats} className={character.class} />}
      </div>
      {weakest.length > 0 && (
        <div className={classes.upgrades}>
          <span className={classes.quiet}>Lowest item levels</span>
          {weakest.map((g) => (
            <span key={g.itemLevel}>
              {g.slots.join(", ")} <b>{g.itemLevel}</b>
            </span>
          ))}
        </div>
      )}
    </section>
  );
};
