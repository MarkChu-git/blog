/** Links shown as what they are (LinkFace.astro, LinkCard.astro). */
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { linkMark } from "./marks.stylex";

const FORCED = "@media (forced-colors: active)";
const MOUSE = "@media (hover: hover)";
const STILL = "@media (prefers-reduced-motion: reduce)";
const DARK = "@media (prefers-color-scheme: dark)";
/** Where there is room for the words beside the picture. */
const BESIDE = "@container (min-width: 30rem)";

const EDGE = "inset 0 0 0 1px var(--edge)";
/** Its lightness is turned round, not its colours. */
const TURNED = "invert(0.9) hue-rotate(180deg)";

export const link = stylex.create({
	root: {
		"--edge": {
			default: "var(--color-border)",
			[MOUSE]: {
				default: null,
				":has(summary:hover, .embed-card:hover)": "var(--color-border-emphasized)",
			},
		},
		position: "relative",
		textAlign: "start",
		containerType: "inline-size",
	},
	icon: {
		flexShrink: 0,
		// The mark is centred, the text beside it gives the line.
		alignSelf: "center",
		inlineSize: "1em",
		blockSize: "1em",
		fill: "currentColor",
	},
	way: {
		color: "inherit",
		textDecoration: "none",
		cursor: "pointer",
		userSelect: "none",
		WebkitTouchCallout: "none",
	},
	cover: {
		display: "block",
		margin: 0,
		borderRadius: 0,
		objectFit: "cover",
		cursor: "inherit",
		backgroundColor: colorVars["--color-background-muted"],
	},
	title: {
		color: colorVars["--color-text-primary"],
		fontWeight: 510,
		textWrap: "var(--running-wrap)",
		overflowWrap: "anywhere",
	},
	by: { color: colorVars["--color-text-secondary"], fontSize: "0.875rem" },
	site: { display: "inline-flex", alignItems: "baseline", gap: "0.4em" },
	// Under what is shown: its name, and the way to it.
	under: {
		display: "flex",
		alignItems: "baseline",
		justifyContent: "space-between",
		gap: "0 1rem",
		margin: "0.75rem 0 0",
		color: colorVars["--color-text-secondary"],
		fontSize: "0.875rem",
		lineHeight: 1.5,
		textAlign: "start",
		textWrap: "var(--running-wrap)",
	},
	out: {
		flexShrink: 0,
		color: {
			default: colorVars["--color-text-secondary"],
			[MOUSE]: {
				default: colorVars["--color-text-secondary"],
				":hover": colorVars["--color-text-primary"],
			},
		},
	},
});

// What opens: the player lies over what it was opened from, which shows until it has loaded.
export const stage = stylex.create({
	details: {
		position: "relative",
		overflow: "hidden",
		borderWidth: { default: null, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "0.875rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "var(--shadow-low)",
		outline: { default: null, ":has(summary:focus-visible)": "2px solid var(--color-accent)" },
		outlineOffset: { default: null, ":has(summary:focus-visible)": "2px" },
		"::after": {
			content: '""',
			position: "absolute",
			inset: 0,
			zIndex: 2,
			borderRadius: "inherit",
			boxShadow: EDGE,
			pointerEvents: "none",
		},
	},
	summary: {
		position: { default: "relative", [stylex.when.ancestor("[open]", linkMark)]: "absolute" },
		inset: { default: null, [stylex.when.ancestor("[open]", linkMark)]: 0 },
		display: "grid",
		placeItems: "center",
		inlineSize: "100%",
		aspectRatio: "var(--ratio)",
		listStyle: "none",
		outline: { default: null, ":focus-visible": "none" },
		// Some players are partly clear, and what they lie on would show through.
		opacity: { default: null, [stylex.when.ancestor("[open]", linkMark)]: 0 },
		transitionProperty: { default: null, [stylex.when.ancestor("[open]", linkMark)]: "opacity" },
		transitionDuration: { default: null, [stylex.when.ancestor("[open]", linkMark)]: "300ms" },
		transitionDelay: { default: null, [stylex.when.ancestor("[open]", linkMark)]: "600ms" },
		"::-webkit-details-marker": { display: "none" },
	},
	cover: {
		position: "absolute",
		inset: 0,
		inlineSize: "100%",
		blockSize: "100%",
		maxBlockSize: "none",
	},
	key: {
		position: "relative",
		display: { default: "grid", "@media print": "none" },
		placeItems: "center",
		inlineSize: "3.5rem",
		blockSize: "3.5rem",
		borderWidth: { default: null, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "1rem",
		color: colorVars["--color-text-primary"],
		fontSize: "1.5rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: "inset 0 0 0 1px var(--color-border), var(--shadow-low)",
		visibility: { default: null, [stylex.when.ancestor("[open]", linkMark)]: "hidden" },
		scale: { default: null, [stylex.when.ancestor(":is(details):active", linkMark)]: 0.92 },
		transitionProperty: { default: "scale", [STILL]: "none" },
		transitionDuration: "200ms",
		transitionTimingFunction: "var(--ease-out)",
	},
	line: {
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 1.75,
		strokeLinecap: "round",
		strokeLinejoin: "round",
	},
	tall: { inlineSize: "min(100%, 20rem)", marginInline: "auto" },
});

export const player = stylex.create({
	root: {
		position: "relative",
		zIndex: 1,
		inlineSize: "100%",
		blockSize: "var(--height, auto)",
		aspectRatio: "var(--ratio, auto)",
		borderWidth: 0,
		borderRadius: "0.875rem",
		// The players that have a dark side take it from here.
		colorScheme: "inherit",
	},
	// One in the place of a card is a block already, and says nothing of it: in the lens it is not
	// there at all until it is turned to (notes.css).
	alone: { display: "block" },
	// A frame that says another scheme than its page is painted white or black behind (`scheme` in
	// src/link/types.ts).
	light: { colorScheme: "light" },
	system: { colorScheme: "light dark" },
	// A map or a graph has no dark side of its own.
	turned: {
		colorScheme: "light",
		filter: {
			default: null,
			':is([data-theme="dark"] *)': TURNED,
			[DARK]: { default: null, ':not([data-theme="light"] *)': TURNED },
		},
	},
	// A post is loaded where nobody sees it, since only then it says how tall it is.
	post: {
		position: {
			default: "absolute",
			[stylex.when.ancestor("[data-post-here]", linkMark)]: "static",
		},
		inset: "0 0 auto",
		marginInline: "auto",
		aspectRatio: "auto",
		// Each has corners of its own.
		borderRadius: 0,
		// Not `visibility`: a browser does not lay out a frame of another site that is hidden, and then
		// it never knows how tall it is. It is `inert` until it is there (src/scripts/posts.ts).
		opacity: {
			default: 0,
			[stylex.when.ancestor("[data-post-here]", linkMark)]: 1,
		},
	},
	// The card made here and the one of the other site lie in one place.
	place: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)" },
	inPlace: { gridArea: "1 / 1" },
});

// A post: somebody's words in this site's letters, until the real one has come. And a page.
export const post = stylex.create({
	ground: {
		borderWidth: { default: null, [FORCED]: "1px" },
		borderStyle: { default: null, [FORCED]: "solid" },
		borderRadius: "0.875rem",
		backgroundColor: {
			default: colorVars["--color-background-card"],
			"[data-post-here]": "transparent",
		},
		boxShadow: {
			default: `${EDGE}, var(--shadow-low)`,
			"[data-post-here]": "none",
		},
	},
	// As wide as the widest of the real ones, so that nothing moves sideways.
	narrow: { maxInlineSize: "34.375rem", marginInline: "auto" },
	until: {
		display: {
			default: null,
			[stylex.when.ancestor("[data-post-here]", linkMark)]: "none",
		},
	},
	cardUntil: {
		display: {
			default: "grid",
			[stylex.when.ancestor("[data-post-here]", linkMark)]: "none",
		},
	},
	quote: { padding: "1.25rem" },
	words: {
		margin: 0,
		padding: 0,
		color: colorVars["--color-text-primary"],
		fontSize: "1.0625rem",
		fontWeight: "inherit",
		lineHeight: 1.6,
		letterSpacing: "normal",
		whiteSpace: "pre-line",
		overflowWrap: "anywhere",
		"::before": { content: "none" },
	},
	cover: {
		inlineSize: "100%",
		blockSize: "auto",
		maxBlockSize: "26rem",
		margin: "1rem 0 0",
		borderRadius: "0.5rem",
	},
	// Threads is its thread.
	threaded: {
		position: "relative",
		padding: "1.25rem 1.25rem 1.25rem 3.5rem",
		"::before": {
			content: '""',
			position: "absolute",
			inset: "1.5rem auto 3.25rem 1.625rem",
			borderInlineStartWidth: "2px",
			borderInlineStartStyle: "solid",
			borderInlineStartColor: colorVars["--color-border-emphasized"],
		},
	},
	threadedIcon: {
		position: "absolute",
		inset: "auto auto 1.25rem 1rem",
		fontSize: "1.375rem",
		color: colorVars["--color-text-primary"],
	},
});

// A page: its picture above the words, or beside them where there is room. It is whole in both.
export const card = stylex.create({
	root: {
		display: "grid",
		overflow: "hidden",
		borderRadius: "inherit",
		gridTemplateColumns: {
			default: null,
			":has(img)": { default: null, [BESIDE]: "minmax(0, 1fr) 16rem" },
		},
	},
	words: {
		display: "grid",
		alignContent: "center",
		gap: "0.25rem",
		minInlineSize: 0,
		padding: "1rem 1.25rem",
	},
	site: { color: colorVars["--color-text-secondary"], fontSize: "0.8125rem" },
	line: {
		display: "-webkit-box",
		overflow: "hidden",
		WebkitBoxOrient: "vertical",
		WebkitLineClamp: 2,
		lineHeight: 1.5,
	},
	cover: {
		gridRow: 1,
		gridColumn: { default: null, [BESIDE]: 2 },
		inlineSize: "100%",
		blockSize: { default: "auto", [BESIDE]: "100%" },
		minBlockSize: { default: null, [BESIDE]: "8.4rem" },
		maxBlockSize: "none",
		aspectRatio: "1200 / 630",
		borderStyle: "solid",
		borderColor: "var(--edge)",
		borderWidth: { default: "0 0 1px", [BESIDE]: "0 0 0 1px" },
	},
	// It holds the place of a player. Loaded is not yet drawn: most of them need another second.
	waiting: {
		gridArea: "1 / 1",
		zIndex: 2,
		display: "grid",
		containerType: "size",
		blockSize: "var(--height, auto)",
		aspectRatio: "var(--ratio, auto)",
		borderRadius: "0.875rem",
		backgroundColor: colorVars["--color-background-card"],
		boxShadow: EDGE,
		visibility: { default: null, "[hidden]": "hidden" },
		opacity: { default: null, "[hidden]": 0 },
		pointerEvents: { default: null, "[hidden]": "none" },
		transition: {
			default: null,
			"[hidden]": "opacity 300ms var(--ease-out) 1s, visibility 0s 1.3s",
		},
		gridTemplateColumns: { default: null, ":has(img)": "minmax(0, 1fr) min(45%, 16rem)" },
	},
	waitingCover: {
		gridColumn: 2,
		blockSize: "100%",
		minBlockSize: 0,
		borderWidth: { default: 0, [BESIDE]: "0 0 0 1px" },
	},
});
