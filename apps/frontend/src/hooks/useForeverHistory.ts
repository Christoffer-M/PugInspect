import { useLocalStorage } from "@mantine/hooks";

// Separate from the retail "searchHistory" key: Forever characters have no
// realm, and the retail drawer would build /$region/$realm/$name links for them.
const STORAGE_KEY = "foreverSearchHistory";
const MAX_ENTRIES = 12;

export type ForeverHistoryEntry = {
  region: string;
  /** Lowercase first-surname, the URL segment. */
  slug: string;
  /** "First Surname" as Blizzard spells it. */
  displayName: string;
  class?: string;
  /** Readiness gaps when last viewed, for the "You looked at" card. */
  gaps?: number;
  timestamp: number;
};

const same = (a: Pick<ForeverHistoryEntry, "region" | "slug">, b: Pick<ForeverHistoryEntry, "region" | "slug">) =>
  a.region === b.region && a.slug === b.slug;

/** Recently viewed Forever characters, kept in this browser only. */
export function useForeverHistory() {
  const [history, setHistory] = useLocalStorage<ForeverHistoryEntry[]>({
    key: STORAGE_KEY,
    defaultValue: [],
    getInitialValueInEffect: false,
  });

  const add = (entry: Omit<ForeverHistoryEntry, "timestamp">) =>
    setHistory((prev) =>
      [{ ...entry, timestamp: Date.now() }, ...prev.filter((e) => !same(e, entry))].slice(0, MAX_ENTRIES),
    );

  return { history, add };
}
