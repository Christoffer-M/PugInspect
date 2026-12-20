import classes from "./Forever.module.css";

/**
 * Blizzard answers 404 for two reasons the player can't see from outside, and
 * both need saying: spelling is rarely the problem.
 */
export const ForeverNotFound: React.FC<{ displayName: string; region: string }> = ({ displayName, region }) => (
  <section className={classes.notFound} aria-labelledby="forever-not-found">
    <h1 id="forever-not-found" className={classes.sectionTitle} style={{ fontSize: 24 }}>
      No public profile for {displayName} ({region.toUpperCase()})
    </h1>
    <p className={classes.charLine}>Blizzard doesn't share this character. Usually that's one of:</p>
    <ul>
      <li>
        <strong>It's below level 10, or hasn't logged out yet.</strong> A Forever character shows up once it reaches
        level 10 and has logged out at least once.
      </li>
      <li>
        <strong>The player's privacy setting is off.</strong> Battle.net Account Settings → Privacy → Game Data &amp;
        Profile → <em>Community Sites and Apps</em> hides the character from sites like this one, even though it
        still shows in-game and on the guild roster.
      </li>
    </ul>
    <p className={classes.fine}>Otherwise, check both halves of the name and the region.</p>
  </section>
);
