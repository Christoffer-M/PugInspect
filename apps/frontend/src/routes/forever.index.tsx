import { createFileRoute, Link } from "@tanstack/react-router";
import { getClassColor } from "@repo/ui";
import { ForeverPage } from "../components/forever/ForeverPage";
import { foreverRobots } from "../components/forever/foreverRobots";
import { ForeverSearchForm } from "../components/forever/ForeverSearchForm";
import { useForeverHistory, type ForeverHistoryEntry } from "../hooks/useForeverHistory";
import classes from "../components/forever/Forever.module.css";

const gapsLabel = (e: ForeverHistoryEntry) =>
  e.gaps === undefined ? null : e.gaps === 0 ? "ready" : `${e.gaps} ${e.gaps === 1 ? "gap" : "gaps"}`;

const ForeverHome: React.FC = () => {
  const { history } = useForeverHistory();
  const recent = history.slice(0, 8);

  return (
    <ForeverPage>
      <div className={classes.landing}>
        <p className={classes.eyebrow}>World of Warcraft: Forever</p>
        <h1 className={classes.heroTitle}>Read an applicant before you invite them.</h1>
        <p className={classes.heroText}>
          There is no score to hide behind at sixty. So this side of the site answers the question a raid lead
          actually asks: is the gear enchanted, is the build sane, has the boss been killed before.
        </p>

        <section className={classes.searchCard} aria-label="Find a Forever character">
          <ForeverSearchForm variant="hero" />
          <p className={classes.fine} style={{ marginTop: 14, fontSize: 13 }}>
            No realm box: Forever characters carry a surname instead, and the pair is unique across the region. Type
            both halves — <span style={{ color: "#c9d1e0" }}>Rhenna Thornvale</span>.
          </p>
        </section>

        {recent.length > 0 && (
          <section className={classes.recent} aria-labelledby="forever-recent">
            <h2 id="forever-recent" className={classes.sectionTitleSmall}>
              You looked at
            </h2>
            <div className={classes.recentGrid}>
              {recent.map((e) => (
                <Link
                  key={`${e.region}/${e.slug}`}
                  to="/forever/$region/$name"
                  params={{ region: e.region, name: e.slug }}
                  className={classes.recentCard}
                >
                  <p className={classes.recentName} style={{ color: getClassColor(e.class) }}>
                    {e.displayName}
                  </p>
                  <p className={classes.fine}>
                    {[e.class, e.region.toUpperCase(), gapsLabel(e)].filter(Boolean).join(" · ")}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </ForeverPage>
  );
};

export const Route = createFileRoute("/forever/")({
  // Keep the title in sync with scripts/prerender.mjs.
  head: () => ({
    meta: [{ title: "WoW: Forever Raid Readiness Check | PugInspect" }, ...foreverRobots],
  }),
  component: ForeverHome,
});
