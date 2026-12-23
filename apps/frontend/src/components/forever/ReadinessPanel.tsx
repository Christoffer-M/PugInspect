import type { ForeverCheckData } from "../../queries/forever-character";
import { ForeverCheckKind } from "../../graphql/graphql";
import { slotLabel } from "./foreverName";
import { OK, WARN } from "./colors";
import classes from "./Forever.module.css";

function checkNote(check: ForeverCheckData): string {
  switch (check.kind) {
    case ForeverCheckKind.Enchants:
      return check.passed
        ? "Every enchantable slot is enchanted"
        : `Not enchanted: ${check.missing.map(slotLabel).join(", ")}`;
    case ForeverCheckKind.Cap:
      return check.passed ? "At the cap" : "Below the cap";
    case ForeverCheckKind.Attunement:
      return check.passed ? "Attuned on this character" : `Not attuned for ${check.target}`;
  }
}

export const CheckTile: React.FC<{ check: ForeverCheckData }> = ({ check }) => {
  const color = check.passed ? OK : WARN;
  return (
    <div className={classes.checkTile} style={{ borderTopColor: color }}>
      <p className={classes.checkLabel}>{check.label}</p>
      <p className={classes.checkValue}>
        <span className={classes.checkNumber} style={{ color }}>
          {check.value}
        </span>
        <span className={classes.muted} style={{ fontSize: 13 }}>
          {check.target}
        </span>
      </p>
      <p className={classes.checkNote}>
        <span aria-hidden="true" style={{ color }}>
          {check.passed ? "✓" : "!"}
        </span>
        <span>{checkNote(check)}</span>
      </p>
    </div>
  );
};

/** The check tiles: only checks that can fail and had data to judge. */
export const ReadinessPanel: React.FC<{ checks: ForeverCheckData[] }> = ({ checks }) => (
  <section aria-labelledby="forever-readiness" style={{ marginTop: 32 }}>
    <h2 id="forever-readiness" className={classes.sectionTitle}>
      Raid readiness
    </h2>
    {checks.length > 0 ? (
      <div className={classes.checks}>
        {checks.map((c) => (
          <CheckTile key={`${c.kind}-${c.label}`} check={c} />
        ))}
      </div>
    ) : (
      <p className={classes.fine}>Nothing to check: Blizzard returned no gear for this character.</p>
    )}
  </section>
);
