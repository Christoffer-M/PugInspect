import type { ForeverStatsData } from "../../queries/forever-character";
import { resistances, statGroups } from "./statGroups";
import classes from "./ForeverGear.module.css";

/** The character's stats: beside the gear, or below it on a narrow screen. */
export const StatsColumn: React.FC<{ stats: ForeverStatsData; className: string | null | undefined }> = ({
  stats,
  className,
}) => {
  const groups = statGroups(stats, className);
  const resists = resistances(stats);
  if (groups.length === 0 && resists.length === 0) return null;
  return (
    <aside className={classes.stats} aria-label="Stats">
      {groups.map((g) => (
        <div key={g.name}>
          <h3 className={classes.statsTitle}>{g.name}</h3>
          <dl className={classes.statRows}>
            {g.rows.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      {resists.length > 0 && (
        <div>
          <h3 className={classes.statsTitle}>Resistances</h3>
          <dl className={classes.resists}>
            {resists.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </aside>
  );
};
