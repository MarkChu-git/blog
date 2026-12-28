/**
 * Callouts (Callout.astro): what they have in common, and then the shape of each. What is inside
 * one comes from Inkstone without a class, and is set in blocks.css.
 */
import { colorVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Tone } from "../../inkstone/html";

const FORCED = "@media (forced-colors: active)";
/** The colour of its tone, as a wash. */
const WASH = "color-mix(in srgb, var(--tone) 9%, transparent)";
const LOW = "inset 0 0 0 1px var(--color-border), var(--shadow-low)";

const styles = stylex.create({
	root: {
		// A note is no warning: it has no colour, or it would look like danger.
		"--tone": colorVars["--color-text-secondary"],
		// Mixed toward the text colour, so that small labels are easy to read.
		"--tone-text": "color-mix(in srgb, var(--tone) 75%, var(--color-text-primary))",
		position: "relative",
		padding: "1rem 1.25rem",
		borderWidth: { default: null, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "0.875rem",
		fontSize: "0.95em",
		lineHeight: 1.7,
	},
	head: {
		display: "flex",
		alignItems: "center",
		gap: "0.625rem",
		color: "var(--tone-text)",
		fontWeight: 600,
		lineHeight: 1.5,
	},
	icon: { flexShrink: 0, display: "grid", placeItems: "center" },
	drawing: {
		inlineSize: "1.25rem",
		blockSize: "1.25rem",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 1.75,
		strokeLinecap: "round",
		strokeLinejoin: "round",
	},
	body: { marginBlockStart: "0.25rem" },
});

const roots = stylex.create({
	// Something beside the point: a slip of paper.
	note: { backgroundColor: colorVars["--color-background-card"], boxShadow: LOW },
	// A fact, printed on the page itself.
	info: { backgroundColor: "color-mix(in srgb, var(--tone) 6%, transparent)" },
	// The whole in a few words, or one case of it: set between two lines, as in a journal.
	summary: {
		padding: "1rem 0",
		borderWidth: "1px 0",
		borderStyle: "solid",
		borderColor: colorVars["--color-border-emphasized"],
		borderRadius: 0,
	},
	example: { borderStyle: "dashed" },
	// A hand: washed in its colour, the icon on a key.
	tip: { "--tone": colorVars["--color-text-success"], backgroundColor: WASH },
	// Over and done with: a line, not a box.
	success: { "--tone": colorVars["--color-text-success"], padding: 0 },
	// Open: a question, or something still to be done.
	open: {
		borderWidth: "1.5px",
		borderStyle: "dashed",
		borderColor: "color-mix(in srgb, var(--tone) 45%, transparent)",
	},
	question: { "--tone": colorVars["--color-text-warning"] },
	// What is not to be missed is printed in ink, as the button is.
	important: {
		"--tone": colorVars["--color-background-body"],
		"--tone-text": colorVars["--color-background-body"],
		"--color-accent-muted": "color-mix(in srgb, var(--color-background-body) 16%, transparent)",
		backgroundColor: colorVars["--color-text-primary"],
		color: colorVars["--color-background-body"],
	},
	// Tape along the top.
	warning: {
		"--tone": colorVars["--color-text-warning"],
		overflow: "hidden",
		padding: "1.5rem 1.25rem 1rem",
		backgroundColor: WASH,
		"::before": {
			content: '""',
			position: "absolute",
			inset: "0 0 auto",
			blockSize: "0.5rem",
			backgroundImage:
				"repeating-linear-gradient(-45deg, var(--tone) 0 0.625rem, color-mix(in srgb, var(--tone) 25%, transparent) 0 1.25rem)",
		},
	},
	// A plate with its name on it.
	danger: {
		"--tone": colorVars["--color-text-error"],
		overflow: "hidden",
		padding: 0,
		boxShadow: "inset 0 0 0 1.5px var(--tone)",
	},
	// A sign of the writer's, on a key, and what it has to say beside it.
	signed: {
		"--tone-text": colorVars["--color-text-primary"],
		display: "grid",
		gridTemplateColumns: "auto minmax(0, 1fr)",
		alignItems: "center",
		columnGap: "1rem",
		padding: 0,
		borderRadius: 0,
	},
});

const heads = stylex.create({
	danger: {
		padding: "0.5rem 1.25rem",
		backgroundColor: "var(--tone)",
		color: colorVars["--color-background-body"],
	},
	signed: { display: "contents" },
});

const icons = stylex.create({
	tip: {
		inlineSize: "2rem",
		blockSize: "2rem",
		borderRadius: "0.625rem",
		backgroundColor: "color-mix(in srgb, var(--tone) 14%, var(--color-background-card))",
	},
	success: {
		inlineSize: "1.375rem",
		blockSize: "1.375rem",
		borderRadius: "50%",
		backgroundColor: "var(--tone)",
		color: colorVars["--color-background-body"],
	},
	signed: {
		gridRow: "1 / span 2",
		alignSelf: "start",
		inlineSize: "2.75rem",
		blockSize: "2.75rem",
		borderRadius: "0.75rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: LOW,
		fontSize: "1.25rem",
		lineHeight: 1,
	},
});

const drawings = stylex.create({
	success: { inlineSize: "0.875rem", blockSize: "0.875rem", strokeWidth: 3 },
});

const bodies = stylex.create({
	success: { paddingInlineStart: spacingVars["--spacing-8"] },
	danger: { marginBlockStart: 0, padding: "0.875rem 1.25rem 1rem" },
	signed: { gridColumn: 2, marginBlockStart: 0 },
	alone: { gridRow: "1 / span 2" },
});

const TONES = {
	note: [roots.note],
	info: [roots.info],
	summary: [roots.summary],
	todo: [roots.open],
	tip: [roots.tip],
	success: [roots.success],
	important: [roots.important],
	example: [roots.summary, roots.example],
	question: [roots.question, roots.open],
	warning: [roots.warning],
	danger: [roots.danger],
} as const;

/** What each part of a callout wears. One with a sign of the writer's has no shape of its tone. */
export function calloutLook(tone: Tone, { isSigned = false, isNamed = true } = {}) {
	if (isSigned) {
		return {
			root: [styles.root, roots.signed],
			head: [styles.head, heads.signed],
			icon: [styles.icon, icons.signed],
			drawing: [styles.drawing],
			body: [styles.body, bodies.signed, !isNamed && bodies.alone],
		};
	}
	return {
		root: [styles.root, ...TONES[tone]],
		head: [styles.head, tone === "danger" && heads.danger],
		icon: [styles.icon, tone === "tip" && icons.tip, tone === "success" && icons.success],
		drawing: [styles.drawing, tone === "success" && drawings.success],
		body: [styles.body, tone === "danger" && bodies.danger, tone === "success" && bodies.success],
	};
}
