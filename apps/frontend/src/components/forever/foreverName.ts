/** Forever regions. KR and TW exist too, but only EU and US were verified. */
export const FOREVER_REGIONS = ["eu", "us"] as const;
export type ForeverRegion = (typeof FOREVER_REGIONS)[number];

/**
 * "Rhenna Thornvale" / "rhenna-thornvale" → "rhenna-thornvale". Null without
 * both halves: a Forever character is first name + surname, unique per region.
 * Mirrors foreverSlug in the backend's ForeverService.
 */
export function foreverSlug(input: string): string | null {
  const parts = input.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
  return parts.length >= 2 ? parts.join("-") : null;
}

/** "rhenna-thornvale" → "Rhenna Thornvale", for before the API has answered. */
export function displayFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

/** Blizzard slot token → the label the gear grid shows. */
export const SLOT_LABELS: Record<string, string> = {
  HEAD: "Head",
  NECK: "Neck",
  SHOULDER: "Shoulders",
  BACK: "Back",
  CHEST: "Chest",
  WRIST: "Wrist",
  HANDS: "Hands",
  WAIST: "Waist",
  LEGS: "Legs",
  FEET: "Feet",
  FINGER_1: "Ring 1",
  FINGER_2: "Ring 2",
  TRINKET_1: "Trinket 1",
  TRINKET_2: "Trinket 2",
  MAIN_HAND: "Main hand",
  OFF_HAND: "Off hand",
  RANGED: "Ranged",
};

export const slotLabel = (slot: string) => SLOT_LABELS[slot] ?? slot.toLowerCase().replace(/_/g, " ");

/** "snapshot 14 min ago" */
export function snapshotAge(fetchedAt: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now / 1000 - fetchedAt) / 60));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}
