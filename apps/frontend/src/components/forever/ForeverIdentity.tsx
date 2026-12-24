import { Tooltip } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { getClassColor } from "@repo/ui";
import type { ForeverCharacterData } from "../../queries/forever-character";
import { OK, WARN } from "./colors";
import { gapsTip, gearScoreTip, headerStats } from "./headerStats";
import classes from "./Forever.module.css";

/** Avatar, or a class-coloured initial while Blizzard hasn't rendered one
 *  (character-media can 404 for hours after a character first appears). */
const Avatar: React.FC<{ url: string | null | undefined; name: string; color: string }> = ({ url, name, color }) =>
  url ? (
    <img className={classes.avatar} src={url} alt="" style={{ borderColor: color }} />
  ) : (
    <div
      className={classes.avatarInitial}
      aria-hidden="true"
      style={{ borderColor: color, color, background: `${color}1a` }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );

/** With a tip, hovering anywhere on the stat opens it. The icon shows there is
 *  one, and is what keyboards focus and screen readers read. */
const Stat: React.FC<{ label: string; value: string; color?: string; tip?: string }> = ({ label, value, color, tip }) => {
  const stat = (
    <div className={classes.stat}>
      <dt className={classes.statLabel}>
        {label}
        {tip && <IconInfoCircle size={14} className={classes.statInfo} tabIndex={0} role="img" aria-label={tip} />}
      </dt>
      <dd className={classes.statValue} style={{ color }}>
        {value}
      </dd>
    </div>
  );
  if (!tip) return stat;
  return (
    <Tooltip label={tip} position="bottom" withArrow multiline w={260} events={{ hover: true, focus: true, touch: true }}>
      {stat}
    </Tooltip>
  );
};

export const ForeverIdentity: React.FC<{ character: ForeverCharacterData }> = ({ character: c }) => {
  const classColor = getClassColor(c.class);
  const fullName = `${c.name} ${c.surname}`;
  const levelling = c.level < c.readiness.levelCap;
  const { gaps } = c.readiness;
  const { itemLevel, gearScore } = headerStats(c.gear);
  const who = [`Level ${c.level}`, c.race, c.class].filter(Boolean).join(" ");

  return (
    <section className={classes.identity} aria-label="Character">
      <div className={classes.who}>
        <Avatar url={c.avatarUrl} name={c.name} color={classColor} />
        <div style={{ minWidth: 0 }}>
          <h1 className={classes.charName} style={{ color: classColor }}>
            {fullName}
          </h1>
          <p className={classes.charLine}>
            {who}
            {c.guild && <span className={classes.muted}> · «{c.guild}»</span>}
          </p>
          <div className={classes.chips}>
            <span className={classes.chip}>{c.region}</span>
            <span className={classes.chipGold}>Forever</span>
            {c.ruleset && <span className={classes.chip}>{c.ruleset}</span>}
          </div>
        </div>
      </div>

      <dl className={classes.stats}>
        <Stat label="Item level" {...itemLevel} />
        <Stat label="GearScore" {...gearScore} tip={gearScoreTip(c.gear, c.class)} />
        <Stat
          label="Gaps"
          value={String(gaps)}
          color={gaps === 0 && !levelling ? OK : WARN}
          tip={gapsTip(c.level, c.readiness.levelCap)}
        />
      </dl>
    </section>
  );
};
