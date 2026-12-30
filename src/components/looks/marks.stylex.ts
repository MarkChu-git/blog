import * as stylex from "@stylexjs/stylex";

/** The roots whose state shows in what is inside them: whether it is open, plays, or has come. */
export const panelMark = stylex.defineMarker();
export const linkMark = stylex.defineMarker();
/** The way to the same song at its own site, which hides when the player is there. */
export const awayMark = stylex.defineMarker();
