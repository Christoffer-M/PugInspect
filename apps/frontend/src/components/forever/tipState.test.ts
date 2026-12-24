import { describe, expect, it } from "vitest";
import { NO_TIP, openSlot, tipReducer, type TipAction } from "./tipState";

const after = (...actions: TipAction[]) => openSlot(actions.reduce(tipReducer, NO_TIP));
const hover = (slot: string | null): TipAction => ({ type: "hover", slot });
const focus = (slot: string | null): TipAction => ({ type: "focus", slot });
const click = (slot: string): TipAction => ({ type: "toggle", slot });

describe("tipReducer", () => {
  it("returns to the focused item when the mouse leaves another", () => {
    expect(after(focus("HEAD"), hover("LEGS"))).toBe("LEGS");
    expect(after(focus("HEAD"), hover("LEGS"), hover(null))).toBe("HEAD");
  });

  it("keeps a clicked item open after the mouse and focus leave", () => {
    expect(after(hover("HEAD"), focus("HEAD"), click("HEAD"), hover(null), focus(null))).toBe("HEAD");
  });

  it("closes on a second click, though the item is still hovered and focused", () => {
    expect(after(hover("HEAD"), focus("HEAD"), click("HEAD"), click("HEAD"))).toBeNull();
  });

  it("moves the pin to the next clicked item", () => {
    expect(after(click("HEAD"), click("LEGS"))).toBe("LEGS");
  });

  it("closes whatever opened it", () => {
    expect(after(hover("HEAD"), focus("LEGS"), click("FEET"), hover("HEAD"), { type: "close" })).toBeNull();
  });
});
