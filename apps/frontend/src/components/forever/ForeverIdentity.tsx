import { getClassColor } from "@repo/ui";
import type { ForeverCharacterData } from "../../queries/forever-character";
import { snapshotAge } from "./foreverName";
import { OK, WARN } from "./colors";
import { headerStats } from "./headerStats";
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

const Stat: React.FC<{ label: string; value: string; note: string; color?: string }> = ({ label, value, note, color }) => (
  <div className={classes.stat}>
    <dt className={classes.statLabel}>{label}</dt>
    <dd className={classes.statValue} style={{ color }}>
      {value}
    </dd>
    <dd className={classes.statNote}>{note}</dd>
  </div>
);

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

      <div className={classes.stats}>
        <dl className={classes.statRow}>
          <Stat label="Item level" {...itemLevel} />
          <Stat label="GearScore" {...gearScore} />
          <Stat
            label="Gaps to close"
            value={String(gaps)}
            note={levelling ? "still levelling" : gaps === 0 ? "none found" : "see below"}
            color={gaps === 0 && !levelling ? OK : WARN}
          />
        </dl>
        <p className={classes.fine}>
          Checked against <span style={{ color: "#c9d1e0" }}>{c.readiness.targetRaid}</span> · snapshot{" "}
          {snapshotAge(c.fetchedAt)}
        </p>
      </div>
    </section>
  );
};
