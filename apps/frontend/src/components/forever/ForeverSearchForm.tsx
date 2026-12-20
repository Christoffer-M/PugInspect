import { useId, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { FOREVER_REGIONS, foreverSlug, type ForeverRegion } from "./foreverName";
import classes from "./Forever.module.css";

const LAST_REGION_KEY = "foreverRegion";

const initialRegion = (fallback?: string): ForeverRegion => {
  const stored = fallback ?? localStorage.getItem(LAST_REGION_KEY);
  return FOREVER_REGIONS.find((r) => r === stored) ?? "eu";
};

/**
 * Region plus one "Firstname Surname" field: Forever has no realms, and the
 * name pair is unique per region. `hero` is the landing card, `compact` the
 * header form on character pages.
 */
export const ForeverSearchForm: React.FC<{
  variant: "hero" | "compact";
  defaultRegion?: string;
}> = ({ variant, defaultRegion }) => {
  const navigate = useNavigate();
  const id = useId();
  const [region, setRegion] = useState<ForeverRegion>(() => initialRegion(defaultRegion));
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = foreverSlug(name);
    if (!slug) {
      setError("Type both halves of the name: first name and surname.");
      return;
    }
    setError(null);
    localStorage.setItem(LAST_REGION_KEY, region);
    setName("");
    navigate({ to: "/forever/$region/$name", params: { region, name: slug } });
  };

  if (variant === "compact") {
    return (
      <form className={classes.compactForm} onSubmit={submit} role="search">
        <label htmlFor={`${id}-name`} className={classes.srOnly}>
          Character name
        </label>
        <input
          id={`${id}-name`}
          className={classes.compactInput}
          type="text"
          placeholder="Firstname Surname"
          value={name}
          aria-invalid={error ? true : undefined}
          title={error ?? undefined}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <label htmlFor={`${id}-region`} className={classes.srOnly}>
          Region
        </label>
        <select
          id={`${id}-region`}
          className={classes.compactSelect}
          value={region}
          onChange={(e) => setRegion(e.currentTarget.value as ForeverRegion)}
        >
          {FOREVER_REGIONS.map((r) => (
            <option key={r} value={r}>
              {r.toUpperCase()}
            </option>
          ))}
        </select>
        <button type="submit" className={classes.compactButton}>
          Inspect
        </button>
      </form>
    );
  }

  return (
    <form className={classes.searchForm} onSubmit={submit} role="search">
      <div>
        <span className={classes.fieldLabel} id={`${id}-region-label`}>
          Region
        </span>
        <div className={classes.segmented} role="group" aria-labelledby={`${id}-region-label`}>
          {FOREVER_REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              className={classes.segment}
              aria-pressed={region === r}
              onClick={() => setRegion(r)}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className={classes.searchName}>
        <label htmlFor={`${id}-name`} className={classes.fieldLabel}>
          Character
        </label>
        <input
          id={`${id}-name`}
          className={classes.input}
          type="text"
          placeholder="Firstname Surname"
          autoComplete="off"
          value={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => setName(e.currentTarget.value)}
        />
      </div>

      <button type="submit" className={classes.button}>
        Inspect
      </button>

      {error && (
        <p id={`${id}-error`} className={classes.searchError} role="alert">
          {error}
        </p>
      )}
    </form>
  );
};
