import { Link } from "@tanstack/react-router";
import classes from "./GameSwitch.module.css";

export type Game = "retail" | "forever";

/**
 * Two-state Retail / Forever switch, in both headers. People play both: it
 * says which game you are looking at and moves between them in one click.
 */
export const GameSwitch: React.FC<{ current: Game }> = ({ current }) => (
  <div role="group" aria-label="Game version" className={classes.switch}>
    <Link
      to="/"
      className={classes.option}
      data-game="retail"
      data-active={current === "retail" || undefined}
      aria-current={current === "retail" ? "true" : undefined}
    >
      Retail
    </Link>
    <Link
      to="/forever"
      className={classes.option}
      data-game="forever"
      data-active={current === "forever" || undefined}
      aria-current={current === "forever" ? "true" : undefined}
    >
      Forever
    </Link>
  </div>
);
