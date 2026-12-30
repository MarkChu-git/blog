/**
 * The panel of a block of code and its header (CodeBlock.astro). The logo, the first column of the
 * code and the end of the copy button's margin share one inset, and there is as much air over the
 * capitals of the first line and under the last baseline as beside them.
 */
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

export const code = stylex.create({
	root: {
		"--inset": "clamp(1rem, 3vw, 1.25rem)",
		position: "relative",
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		borderRadius: radiusVars["--radius-container"],
		overflow: "hidden",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "var(--shadow-low)",
		outline: {
			default: null,
			":has(pre:focus-visible)": "2px solid var(--focus-outline-color)",
		},
		outlineOffset: { default: null, ":has(pre:focus-visible)": "2px" },
	},
	header: {
		display: "flex",
		alignItems: "center",
		gap: spacingVars["--spacing-2"],
		minHeight: "2.5rem",
		// The copy button floats over the end.
		padding: "0 3rem 0 var(--inset)",
		backgroundColor: "light-dark(var(--color-background-surface), transparent)",
		borderBottomWidth: "1px",
		borderBottomStyle: "solid",
		borderBottomColor: colorVars["--color-border"],
		fontSize: "0.8125rem",
		fontWeight: "var(--font-weight-medium)",
		color: colorVars["--color-text-primary"],
	},
	// Trimmed to the capitals, the box of a name is what the eye centres.
	name: { textBox: "trim-both cap alphabetic" },
	file: { marginBlock: "0.75rem", overflowWrap: "anywhere" },
	folder: { color: colorVars["--color-text-disabled"] },
});
