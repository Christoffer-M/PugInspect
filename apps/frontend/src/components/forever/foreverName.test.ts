import { describe, expect, it } from "vitest";
import { displayFromSlug, foreverSlug, slotLabel, snapshotAge } from "./foreverName";

describe("foreverSlug", () => {
  it("takes 'First Surname' or 'first-surname' in any case", () => {
    expect(foreverSlug("Rhenna Thornvale")).toBe("rhenna-thornvale");
    expect(foreverSlug("  rhenna-THORNVALE ")).toBe("rhenna-thornvale");
  });

  it("needs both halves", () => {
    expect(foreverSlug("Rhenna")).toBeNull();
    expect(foreverSlug("")).toBeNull();
  });
});

describe("displayFromSlug", () => {
  it("title-cases each half", () => {
    expect(displayFromSlug("rhenna-thornvale")).toBe("Rhenna Thornvale");
  });
});

describe("slotLabel", () => {
  it("labels known slots and falls back for new ones", () => {
    expect(slotLabel("MAIN_HAND")).toBe("Main hand");
    expect(slotLabel("NEW_SLOT")).toBe("new slot");
  });
});

describe("snapshotAge", () => {
  const now = 1_797_000_000_000;
  it("reads minutes, then hours", () => {
    expect(snapshotAge(now / 1000 - 14 * 60, now)).toBe("14 min ago");
    expect(snapshotAge(now / 1000 - 3 * 3600, now)).toBe("3 h ago");
    expect(snapshotAge(now / 1000, now)).toBe("just now");
  });
});
