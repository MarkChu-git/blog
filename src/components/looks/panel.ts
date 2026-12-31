/** A panel with a line in it: a sound, a file (Sound.astro, FileCard.astro), a song (song.ts). */
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { panelMark } from "./marks.stylex";

const FORCED = "@media (forced-colors: active)";
const MOUSE = "@media (hover: hover)";
const LOW = "inset 0 0 0 1px var(--color-border), var(--shadow-low)";

export const panel = stylex.create({
	root: {
		display: "grid",
		gridTemplateColumns: "auto minmax(0, 1fr) auto",
		alignItems: "center",
		gap: "0.125rem 1rem",
		padding: "0.875rem 1.25rem 0.875rem 0.875rem",
		borderWidth: { default: null, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "0.875rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: LOW,
		color: "inherit",
		textDecoration: "none",
	},
	icon: {
		inlineSize: "1.25rem",
		blockSize: "1.25rem",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 1.5,
		strokeLinecap: "round",
		strokeLinejoin: "round",
	},
	solid: { fill: "currentColor" },
	// A key like those of the masthead, on its own.
	key: {
		display: "grid",
		placeItems: "center",
		inlineSize: "2.75rem",
		blockSize: "2.75rem",
		padding: 0,
		borderWidth: { default: 0, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "0.75rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: LOW,
		color: colorVars["--color-text-primary"],
	},
	words: { display: "grid", gap: "0.125rem", minInlineSize: 0 },
	title: {
		fontSize: "1rem",
		fontWeight: "var(--font-weight-medium)",
		lineHeight: 1.4,
		textWrap: "var(--running-wrap)",
		overflowWrap: "anywhere",
	},
	about: {
		color: colorVars["--color-text-secondary"],
		fontSize: "0.875rem",
		fontVariantNumeric: "tabular-nums",
		lineHeight: 1.5,
	},
	// For whoever hears the page.
	hidden: {
		position: "absolute",
		inlineSize: "1px",
		blockSize: "1px",
		overflow: "hidden",
		clipPath: "inset(50%)",
	},
});

export const file = stylex.create({
	root: {
		boxShadow: {
			default: LOW,
			[MOUSE]: {
				default: LOW,
				":hover": "inset 0 0 0 1px var(--color-border-emphasized), var(--shadow-low)",
			},
		},
	},
	take: {
		color: {
			default: colorVars["--color-text-disabled"],
			[MOUSE]: {
				default: colorVars["--color-text-disabled"],
				[stylex.when.ancestor(":hover", panelMark)]: colorVars["--color-text-primary"],
			},
		},
	},
});

/** It was told to play, and there is nothing to hear yet. */
const wait = stylex.keyframes({ "50%": { opacity: 0.3 } });
const STILL = "@media (prefers-reduced-motion: reduce)";

// The browser's own player, until src/scripts/sound.ts can work this one.
const thumb = {
	inlineSize: "0.75rem",
	blockSize: "0.75rem",
	borderRadius: "50%",
	backgroundColor: "var(--text, var(--color-text-primary))",
} as const;

export const sound = stylex.create({
	root: {
		gridTemplateColumns: {
			default: "auto minmax(0, 1fr) auto",
			":not([data-ready])": "minmax(0, 1fr)",
		},
		padding: {
			default: "0.875rem 1.25rem 0.875rem 0.875rem",
			":not([data-ready])": "0.875rem 1.25rem",
		},
	},
	// With a picture before the key.
	covered: {
		gridTemplateColumns: {
			default: "auto auto minmax(0, 1fr) auto",
			":not([data-ready])": "auto minmax(0, 1fr) auto",
		},
	},
	cover: {
		inlineSize: "3.5rem",
		blockSize: "3.5rem",
		margin: 0,
		borderRadius: "0.5rem",
		objectFit: "cover",
	},
	key: {
		display: {
			default: "grid",
			[stylex.when.ancestor(":not([data-ready])", panelMark)]: "none",
		},
		cursor: "pointer",
	},
	sign: {
		opacity: {
			default: null,
			[STILL]: { default: null, [stylex.when.ancestor("[data-waits]", panelMark)]: 0.5 },
		},
		animationName: {
			default: null,
			[stylex.when.ancestor("[data-waits]", panelMark)]: { default: wait, [STILL]: "none" },
		},
		animationDuration: "900ms",
		animationTimingFunction: "var(--ease-in-out)",
		animationIterationCount: "infinite",
	},
	play: {
		display: { default: null, [stylex.when.ancestor("[data-playing]", panelMark)]: "none" },
	},
	pause: {
		display: { default: "none", [stylex.when.ancestor("[data-playing]", panelMark)]: "block" },
	},
	words: { gridColumn: "auto / span 2" },
	bar: {
		display: { default: "flex", [stylex.when.ancestor(":not([data-ready])", panelMark)]: "none" },
		alignItems: "center",
		gap: "0.875rem",
		blockSize: "1.5rem",
	},
	way: {
		flexGrow: 1,
		flexShrink: 1,
		flexBasis: "0%",
		minInlineSize: 0,
		blockSize: "1.5rem",
		margin: 0,
		appearance: "none",
		borderRadius: "0.25rem",
		backgroundColor: "transparent",
		backgroundImage:
			"linear-gradient(to right, var(--played, var(--color-accent)) calc(var(--p, 0) * 100%), var(--ahead, var(--color-border-emphasized)) 0)",
		backgroundPosition: "center",
		backgroundSize: "100% 0.25rem",
		backgroundRepeat: "no-repeat",
		cursor: "pointer",
		"::-webkit-slider-thumb": { appearance: "none", ...thumb },
		"::-moz-range-thumb": { borderWidth: 0, ...thumb },
	},
	own: {
		inlineSize: { default: null, [stylex.when.ancestor(":not([data-ready])", panelMark)]: "100%" },
		blockSize: {
			default: null,
			[stylex.when.ancestor(":not([data-ready])", panelMark)]: "2.25rem",
		},
	},
});
