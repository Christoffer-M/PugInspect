import { getClassColor } from "@repo/ui";
import type { ForeverCharacterData } from "../../queries/forever-character";
import { snapshotAge } from "./foreverName";
import { OK, WARN } from "./colors";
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

function verdictTitle(c: ForeverCharacterData): string {
  if (c.level < c.readiness.levelCap) return `Level ${c.level} — still levelling`;
  const { gaps } = c.readiness;
  if (gaps === 0) return "No gaps found";
  return `${gaps} ${gaps === 1 ? "gap" : "gaps"} to close`;
}

export const ForeverIdentity: React.FC<{ character: ForeverCharacterData }> = ({ character: c }) => {
  const classColor = getClassColor(c.class);
  const fullName = `${c.name} ${c.surname}`;
  const verdictColor = c.readiness.gaps === 0 && c.level >= c.readiness.levelCap ? OK : WARN;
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

      <div className={classes.verdict}>
        <div className={classes.verdictRing} style={{ borderColor: verdictColor, color: verdictColor }}>
          {c.readiness.gaps === 0 && c.level >= c.readiness.levelCap ? "✓" : c.readiness.gaps}
        </div>
        <div style={{ minWidth: 0 }}>
          <p className={classes.verdictTitle}>{verdictTitle(c)}</p>
          <p className={classes.fine} style={{ fontSize: 13 }}>
            Checked against <span style={{ color: "#c9d1e0" }}>{c.readiness.targetRaid}</span> · snapshot{" "}
            {snapshotAge(c.fetchedAt)}
          </p>
        </div>
      </div>
    </section>
  );
};
