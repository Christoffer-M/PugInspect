/** Which item's tooltip shows. The mouse wins over keyboard focus, and both over
 *  the item a click or tap pinned open. */
export type TipState = { hovered: string | null; focused: string | null; pinned: string | null };

export type TipAction =
  | { type: "hover" | "focus"; slot: string | null }
  /** A click or tap: pin the item, or unpin and close it. */
  | { type: "toggle"; slot: string }
  | { type: "close" };

export const NO_TIP: TipState = { hovered: null, focused: null, pinned: null };

export const openSlot = (s: TipState) => s.hovered ?? s.focused ?? s.pinned;

export function tipReducer(state: TipState, action: TipAction): TipState {
  switch (action.type) {
    case "hover":
      return { ...state, hovered: action.slot };
    case "focus":
      return { ...state, focused: action.slot };
    case "toggle":
      return state.pinned === action.slot ? NO_TIP : { ...NO_TIP, pinned: action.slot };
    case "close":
      return NO_TIP;
  }
}
