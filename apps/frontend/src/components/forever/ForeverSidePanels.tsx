import type { ForeverCharacterData } from "../../queries/forever-character";
import { DIM, GOLD, OK, WARN } from "./colors";
import classes from "./Forever.module.css";

const Unavailable: React.FC<{ what: string }> = ({ what }) => (
  <p className={classes.fine}>Blizzard didn't return {what} this time.</p>
);

/** Per-tree points and the spec. The tree itself lives on Blizzard's armory —
 *  linked only here, after our own lookup succeeded, because the armory gives
 *  a 500 page (not a 404) for a name it doesn't know. */
export const BuildPanel: React.FC<{ build: ForeverCharacterData["build"]; armoryUrl: string }> = ({
  build,
  armoryUrl,
}) => {
  const max = Math.max(1, ...(build?.trees.map((t) => t.points) ?? []));
  return (
    <section className={classes.panel} aria-labelledby="forever-build">
      <h2 id="forever-build" className={classes.sectionTitleSmall} style={{ marginBottom: 4 }}>
        Build
      </h2>
      <div className={classes.row} style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <span className={classes.muted} style={{ fontSize: 13 }}>
          {build
            ? build.spec
              ? `${build.trees.map((t) => t.points).join(" / ")} — ${build.spec}`
              : "No talent points spent"
            : "Talents unavailable"}
        </span>
        <a className={classes.link} style={{ fontSize: 13 }} href={armoryUrl} target="_blank" rel="noopener noreferrer">
          Full tree on the Armory ↗
        </a>
      </div>
      {build?.trees.map((t) => (
        <div key={t.name} style={{ marginBottom: 10 }}>
          <p className={classes.row} style={{ fontSize: 13, marginBottom: 5 }}>
            <span>{t.name}</span>
            <span className={classes.muted}>{t.points}</span>
          </p>
          <div className={classes.bar}>
            <div className={classes.barFill} style={{ width: `${(t.points / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </section>
  );
};

export const ProfessionsPanel: React.FC<{
  professions: ForeverCharacterData["professions"];
}> = ({ professions }) => {
  const primaries = professions?.filter((p) => !p.secondary) ?? [];
  const secondaries = professions?.filter((p) => p.secondary) ?? [];
  return (
    <section className={classes.panel} aria-labelledby="forever-professions">
      <h2 id="forever-professions" className={classes.sectionTitleSmall}>
        Professions
      </h2>
      {!professions && <Unavailable what="professions" />}
      {professions && primaries.length === 0 && <p className={classes.fine}>No primary professions.</p>}
      {primaries.map((p) => (
        <p key={p.name} className={classes.row}>
          <span>{p.name}</span>
          <span style={{ fontSize: 13, color: p.capped ? OK : WARN }} title={p.capped ? undefined : `Trained up to ${p.rankCap}`}>
            {p.skill} / 300
          </span>
        </p>
      ))}
      {secondaries.length > 0 && (
        <p className={classes.fine} style={{ marginTop: 6 }}>
          {secondaries.map((p) => `${p.name} ${p.skill}`).join(" · ")}
        </p>
      )}
    </section>
  );
};

export const RaidsPanel: React.FC<{ raids: ForeverCharacterData["raids"] }> = ({ raids }) => {
  const accountWide = raids?.filter((r) => r.accountWide).map((r) => r.name) ?? [];
  return (
    <section className={classes.panel} aria-labelledby="forever-raids">
      <h2 id="forever-raids" className={classes.sectionTitleSmall}>
        Raids
      </h2>
      {!raids && <Unavailable what="raid progress" />}
      {raids?.map((raid) => {
        const total = raid.bosses.length;
        const color = raid.killedBosses === total ? OK : raid.killedBosses > 0 ? GOLD : DIM;
        const missing = raid.bosses.filter((b) => b.kills === 0).map((b) => b.name);
        const owner = raid.accountWide ? "this account" : "this character";
        return (
          <div key={raid.slug} style={{ marginBottom: 14 }}>
            <p className={classes.row} style={{ marginBottom: 6 }}>
              <span>
                {raid.name}
                {raid.accountWide && <span className={classes.muted}> · account</span>}
              </span>
              <span style={{ fontSize: 13, color }}>
                {raid.killedBosses} / {total}
              </span>
            </p>
            <div className={classes.bosses}>
              {raid.bosses.map((b) => (
                <span
                  key={b.name}
                  className={classes.boss}
                  title={`${b.name}: ${b.kills} ${b.kills === 1 ? "kill" : "kills"} on ${owner}`}
                  style={{ background: b.kills > 0 ? GOLD : "rgba(61,79,110,0.4)" }}
                />
              ))}
            </div>
            {raid.killedBosses > 0 && missing.length > 0 && (
              <p className={classes.fine} style={{ marginTop: 4 }}>
                Not killed: {missing.join(", ")}
              </p>
            )}
          </div>
        );
      })}
      {accountWide.length > 0 && (
        <p className={classes.fine}>
          {accountWide.join(" and ")} kills come from account-wide achievements, so another character on the
          same Battle.net account may have made them.
        </p>
      )}
    </section>
  );
};
