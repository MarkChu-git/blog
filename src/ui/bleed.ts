import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/**
 * How far a picture in here may go beyond the text (Prose.astro, ArticleFigure): on a phone to the
 * edges of the screen, which is what `Container` keeps free beside it. Not in a list or in the
 * lens.
 */
export const bleed = stylex.create({
	page: { "--bleed": { default: spacingVars["--spacing-6"], "@media (min-width: 640px)": "0px" } },
});
