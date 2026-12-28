/** A button in a text (ButtonLink.astro): ink on the canvas, like every solid button of the site. */
import { colorVars, radiusVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

export const button = stylex.create({
	root: {
		display: "inline-block",
		padding: "var(--spacing-3) var(--spacing-6)",
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: "transparent",
		borderRadius: radiusVars["--radius-element"],
		fontSize: "0.875rem",
		fontWeight: 510,
		textDecoration: "none",
		transitionProperty: "background-color",
		transitionDuration: "100ms",
		transitionTimingFunction: "ease",
		backgroundColor: {
			default: colorVars["--color-text-primary"],
			":hover": "color-mix(in srgb, var(--color-text-primary) 85%, var(--color-background-body))",
		},
		color: colorVars["--color-background-body"],
	},
});
