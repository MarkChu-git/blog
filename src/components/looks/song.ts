/**
 * Music, and games (Song.astro), as what each site is known by (SongCover.astro). What has a shape
 * of its own lies on the page. The others are cards, dark in both themes, so that any cover can be
 * behind the words. The colours here are what those things are made of.
 */
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import type { Look } from "../../link/look";
import { awayMark, panelMark } from "./marks.stylex";
import type { Wear } from "./x";

const FORCED = "@media (forced-colors: active)";
const MOUSE = "@media (hover: hover)";
const STILL = "@media (prefers-reduced-motion: reduce)";
/** No room beside the words: the key is on the cover, and the player under it. */
const PHONE = "@media (max-width: 520px)";
const DESK = "@media (min-width: 521px)";

/** What is beside the cover starts here. */
const BESIDE = "calc(var(--box) + var(--way))";

const turn = stylex.keyframes({ to: { rotate: "1turn" } });

export const song = stylex.create({
	root: {
		"--side": { default: "7.5rem", [PHONE]: "6.5rem" },
		// How wide what stands there is, how far something comes out of it, and how far it is out.
		"--box": "var(--side)",
		"--way": "0rem",
		"--slide": "var(--way)",
		"--ink": "var(--color-on-dark)",
		"--text": "var(--ink)",
		"--vinyl": "rgb(14 14 17)",
		"--key": "var(--ink)",
		"--on-key": "var(--vinyl)",
		// The line of a sound (panel.ts).
		"--played": "var(--text)",
		"--ahead": "color-mix(in srgb, var(--text) 22%, transparent)",
		position: "relative",
		color: "var(--text)",
	},
	card: {
		isolation: "isolate",
		overflow: "hidden",
		backgroundColor: "rgb(27 27 32)",
		boxShadow: "var(--shadow-low)",
		// Lit from above, like every edge here.
		"::after": {
			content: '""',
			position: "absolute",
			inset: 0,
			borderRadius: "inherit",
			boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.1), inset 0 1px 0 rgb(255 255 255 / 0.14)",
			pointerEvents: "none",
		},
	},
	thing: {
		"--text": colorVars["--color-text-primary"],
		backgroundColor: "transparent",
		boxShadow: "none",
	},
	box: { display: "block", padding: 0 },
	// One with the cover on it is the card itself, in the place of all there was.
	whole: {
		outline: {
			default: null,
			"[open]": { default: null, ":has(summary:focus-visible)": "2px solid var(--color-accent)" },
		},
		outlineOffset: {
			default: null,
			"[open]": { default: null, ":has(summary:focus-visible)": "2px" },
		},
	},
	wholeThing: { overflow: { default: null, "[open]": "hidden" } },
	row: {
		display: "grid",
		gridTemplateColumns: `${BESIDE} minmax(0, 1fr) auto`,
		alignItems: "center",
		gap: { default: "0 1.25rem", [PHONE]: "0 1rem" },
		padding: { default: "1rem 1.5rem 1rem 1rem", [PHONE]: "0.875rem" },
	},
	bareRow: { padding: "0.25rem 0.5rem 0.25rem 0" },
	// With a key, which goes onto the cover.
	keyedRow: {
		gridTemplateColumns: {
			default: `${BESIDE} minmax(0, 1fr) auto`,
			[PHONE]: `${BESIDE} minmax(0, 1fr)`,
		},
	},
	summary: {
		listStyle: "none",
		cursor: "pointer",
		userSelect: "none",
		WebkitTouchCallout: "none",
		borderRadius: { default: null, ":focus-visible": "0.875rem" },
		outline: { default: null, ":focus-visible": "2px solid var(--text)" },
		outlineOffset: { default: null, ":focus-visible": "-4px" },
		minBlockSize: {
			default: null,
			[stylex.when.ancestor("[open]", panelMark)]: {
				default: "calc(var(--height) + 2rem)",
				[PHONE]: 0,
			},
		},
		"::-webkit-details-marker": { display: "none" },
	},
	wholeSummary: {
		alignContent: { default: null, [stylex.when.ancestor("[open]", panelMark)]: "start" },
		blockSize: { default: null, [stylex.when.ancestor("[open]", panelMark)]: "var(--height)" },
		minBlockSize: { default: null, [stylex.when.ancestor("[open]", panelMark)]: 0 },
	},
	// The player has come, so the way to its site is gone.
	under: {
		visibility: { default: null, [stylex.when.ancestor(":has(a[hidden])", panelMark)]: "hidden" },
	},

	// The words keep to the record: they give way as it comes out.
	words: {
		gridColumn: 2,
		gridTemplateColumns: "minmax(0, 1fr)",
		translate: "calc(var(--slide) - var(--way)) 0",
		transitionProperty: { default: "translate", [STILL]: "none" },
		transitionDuration: "900ms",
		transitionTimingFunction: "var(--ease-out)",
	},
	// The player of its own site comes where they were.
	givesWay: {
		visibility: {
			default: null,
			[stylex.when.ancestor("[open]", panelMark)]: { default: null, [DESK]: "hidden" },
		},
	},
	wholeKey: {
		visibility: {
			default: null,
			[stylex.when.ancestor("[open]", panelMark)]: { default: null, [DESK]: "hidden" },
			[stylex.when.ancestor(":has(a[hidden])", panelMark)]: "hidden",
		},
	},
	goes: {
		display: {
			default: null,
			[stylex.when.ancestor("[open]", panelMark)]: { default: null, [PHONE]: "none" },
		},
	},
	keyGoes: {
		display: {
			default: "grid",
			[stylex.when.ancestor("[open]", panelMark)]: { default: "grid", [PHONE]: "none" },
		},
	},
	line: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
	title: {
		fontSize: { default: "1.25rem", [PHONE]: "1.125rem" },
		fontWeight: 570,
		lineHeight: 1.35,
	},
	link: {
		color: "inherit",
		textDecoration: { default: "none", [MOUSE]: { default: "none", ":hover": "underline" } },
	},
	two: {
		display: "-webkit-box",
		WebkitBoxOrient: "vertical",
		WebkitLineClamp: 2,
		whiteSpace: "normal",
	},
	soft: { color: "color-mix(in srgb, var(--text) 80%, transparent)" },
	site: {
		display: "flex",
		alignItems: "center",
		gap: "0.4em",
		fontSize: "0.75rem",
		lineHeight: 1.5,
	},
	mark: {
		flexShrink: 0,
		inlineSize: "1em",
		blockSize: "1em",
		fill: "currentColor",
		stroke: "none",
	},
	out: { gridArea: "1 / 3", color: "var(--text)" },
	key: {
		gridArea: { default: "1 / 3", [PHONE]: "1 / 1" },
		justifySelf: { default: null, [PHONE]: "start" },
		zIndex: { default: null, [PHONE]: 2 },
		marginInlineStart: { default: null, [PHONE]: "calc(var(--box) / 2 - 1.5rem)" },
		inlineSize: "3rem",
		blockSize: "3rem",
		borderRadius: "50%",
		backgroundColor: "var(--key)",
		color: "var(--on-key)",
		boxShadow: "0 0.375rem 1.25rem rgb(0 0 0 / 0.35)",
		opacity: { default: null, ":disabled": 0.35 },
		cursor: { default: null, ":disabled": "default" },
	},

	// A song that is a file has the line of a sound (Sound.astro).
	bar: {
		display: {
			default: "flex",
			[stylex.when.ancestor(":is(:not([data-begun]), [data-silent])", panelMark)]: "none",
		},
	},
	silent: {
		display: { default: "none", [stylex.when.ancestor("[data-silent]", panelMark)]: "block" },
		lineHeight: "1.5rem",
	},
	away: { color: "var(--text)", textDecoration: "underline", textUnderlineOffset: "0.25em" },

	player: {
		position: { default: "absolute", [PHONE]: "static" },
		inset: "0 1rem 0 calc(var(--box) + var(--way) + 2.25rem)",
		display: "grid",
		alignItems: "center",
		padding: { default: null, [PHONE]: "0 0.875rem 0.875rem" },
	},
	wholePlayer: { display: "contents" },
	// Until it is there, a way to the same song: some readers cannot reach that site.
	until: {
		gridArea: "1 / 1",
		justifySelf: "center",
		display: "block",
		// Nobody comes to it with the keyboard either.
		visibility: { default: null, "[hidden]": "hidden" },
		opacity: { default: null, "[hidden]": 0 },
		pointerEvents: { default: null, "[hidden]": "none" },
		transitionProperty: { default: null, "[hidden]": "opacity, visibility" },
		transitionDuration: { default: null, "[hidden]": "200ms" },
	},
	wholeUntil: { position: "absolute", inset: "auto auto 0.75rem calc(var(--box) + 2.25rem)" },
	frame: {
		gridArea: "1 / 1",
		position: "relative",
		inlineSize: "100%",
		blockSize: "var(--height)",
		borderWidth: 0,
		borderRadius: "0.75rem",
		colorScheme: "dark",
		opacity: {
			default: null,
			[stylex.when.siblingBefore(":not([hidden])", awayMark)]: 0,
		},
		pointerEvents: {
			default: null,
			[stylex.when.siblingBefore(":not([hidden])", awayMark)]: "none",
		},
		transitionProperty: "opacity",
		transitionDuration: "400ms",
		transitionDelay: "200ms",
	},
	wholeFrame: { position: "absolute", inset: 0, blockSize: "100%", borderRadius: 0 },
	// One that is always white: its lightness is turned round, and what is black then is clear, so
	// that it lies on the card without a box. Some are nearly white and have an edge, which go as
	// well. A frame with another scheme than its page would be painted white behind.
	light: {
		colorScheme: "light",
		borderRadius: 0,
		clipPath: "inset(1px)",
		filter: "brightness(1.1) invert(1) hue-rotate(180deg)",
		mixBlendMode: "screen",
	},
});

export const cover = stylex.create({
	root: {
		gridArea: "1 / 1",
		display: "grid",
		gridTemplateColumns: "100%",
		gridTemplateRows: "100%",
		inlineSize: "var(--box)",
		blockSize: "var(--side)",
	},
	picture: {
		gridArea: "1 / 1",
		inlineSize: "100%",
		blockSize: "100%",
		maxBlockSize: "none",
		margin: 0,
		borderRadius: 0,
		objectFit: "cover",
		cursor: "inherit",
	},
	air: {
		position: "absolute",
		zIndex: -1,
		inset: "-4rem",
		display: { default: null, [FORCED]: "none" },
		inlineSize: "calc(100% + 8rem)",
		maxInlineSize: "none",
		blockSize: "calc(100% + 8rem)",
		filter: "blur(2rem) saturate(1.7) brightness(0.42)",
	},
	sleeve: {
		zIndex: 1,
		borderRadius: "0.5rem",
		boxShadow: "0 0 0 1px rgb(255 255 255 / 0.08), 0.375rem 0 1rem rgb(0 0 0 / 0.45)",
	},
	// A record: rings that catch a lamp from two sides. Only the label turns, so the light stands
	// still.
	disc: {
		gridArea: "1 / 1",
		display: "grid",
		placeItems: "center",
		margin: "2%",
		borderRadius: "50%",
		backgroundImage:
			"conic-gradient(from 18deg, transparent 0 8%, rgb(255 255 255 / 0.26) 14%, transparent 21% 55%, rgb(255 255 255 / 0.18) 64%, transparent 72%), repeating-radial-gradient(circle, var(--vinyl) 0 0.09375rem, rgb(30 30 34) 0.125rem 0.15625rem, var(--vinyl) 0.1875rem)",
		boxShadow: "0 0 0 1px rgb(255 255 255 / 0.18), 0 0.375rem 1rem rgb(0 0 0 / 0.4)",
		translate: "var(--slide) 0",
		transitionProperty: { default: "translate", [STILL]: "none" },
		transitionDuration: "900ms",
		transitionTimingFunction: "var(--ease-out)",
	},
	label: {
		display: "grid",
		placeItems: "center",
		inlineSize: "40%",
		aspectRatio: 1,
		overflow: "hidden",
		borderRadius: "50%",
		backgroundColor: "var(--ink)",
		color: "var(--vinyl)",
		boxShadow: "0 0 0 0.1875rem var(--vinyl)",
		animationName: { default: turn, [STILL]: "none" },
		animationDuration: "5s",
		animationTimingFunction: "linear",
		animationIterationCount: "infinite",
		animationPlayState: {
			default: "paused",
			[stylex.when.ancestor("[data-playing]", panelMark)]: "running",
		},
		"::after": {
			content: '""',
			gridArea: "1 / 1",
			inlineSize: "14%",
			aspectRatio: 1,
			borderRadius: "50%",
			backgroundColor: "var(--vinyl)",
		},
	},
	mark: {
		gridArea: "1 / 1",
		inlineSize: "64%",
		blockSize: "64%",
		fill: "currentColor",
	},

	// NetEase: the turntable of its app, whose arm comes down to play.
	plate: { translate: "none" },
	plateLabel: { inlineSize: "64%", "::after": { content: "none" } },
	arm: {
		gridArea: "1 / 1",
		placeSelf: "start end",
		margin: "-0.5rem -1.5rem 0 0",
		inlineSize: "3rem",
		blockSize: "auto",
		fill: "none",
		stroke: "light-dark(rgb(166 168 178), rgb(236 236 240))",
		strokeWidth: 3,
		strokeLinecap: "round",
		strokeLinejoin: "round",
		filter: "drop-shadow(0 0.25rem 0.25rem rgb(0 0 0 / 0.35))",
		transformOrigin: "79% 11%",
		rotate: { default: "-30deg", [stylex.when.ancestor("[data-playing]", panelMark)]: "0deg" },
		transitionProperty: { default: "rotate", [STILL]: "none" },
		transitionDuration: "900ms",
		transitionTimingFunction: "var(--ease-out)",
	},
	armFoot: { fill: "light-dark(rgb(206 208 216), rgb(200 200 206))" },
	armHead: { strokeWidth: 7, strokeLinecap: "butt" },

	// QQ Music: a CD in its case.
	cd: {
		backgroundImage:
			"conic-gradient(rgb(226 232 238), rgb(172 240 214), rgb(250 236 160), rgb(248 178 208), rgb(176 196 250), rgb(172 240 214), rgb(248 178 208), rgb(226 232 238))",
	},
	cdLabel: {
		inlineSize: "28%",
		backgroundColor: "rgb(255 255 255 / 0.55)",
		boxShadow: "0 0 0 1px rgb(0 0 0 / 0.15)",
		"::after": { inlineSize: "46%" },
	},

	// Mixcloud: a mixtape.
	cassette: {
		gridArea: "1 / 1",
		position: "relative",
		display: "grid",
		gridTemplateColumns: "100%",
		gridTemplateRows: "100%",
		padding: "6% 5% 16%",
		borderRadius: "0.5rem",
		backgroundColor: "rgb(38 38 46)",
		backgroundImage: "linear-gradient(rgb(255 255 255 / 0.16), transparent 30%)",
		boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.14), 0 0.375rem 1rem rgb(0 0 0 / 0.45)",
		// The thick part, where the tape runs past the head.
		"::after": {
			content: '""',
			position: "absolute",
			inset: "auto 20% 0",
			blockSize: "13%",
			backgroundColor: "rgb(255 255 255 / 0.16)",
			clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)",
		},
	},
	sticker: { borderRadius: "0.25rem" },
	window: {
		position: "absolute",
		inset: "38% 22% 30%",
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		padding: "0 6%",
		borderRadius: "1rem",
		backgroundColor: "rgb(18 18 22 / 0.92)",
		boxShadow: "0 0 0 1px rgb(255 255 255 / 0.2)",
	},
	reel: {
		backgroundColor: "transparent",
		inlineSize: "24%",
		backgroundImage: "repeating-conic-gradient(var(--ink) 0 20deg, rgb(140 140 150) 0 60deg)",
		"::after": { inlineSize: "56%" },
	},
});

const HALF = "calc(var(--side) * 0.3)";

const roots = stylex.create({
	// A record or a CD comes out of what it is in.
	sleeved: {
		"--way": { default: "calc(var(--side) * 0.7)", [PHONE]: "calc(var(--side) * 0.5)" },
		"--slide": {
			default: HALF,
			":is([data-playing], [open])": "var(--way)",
			[MOUSE]: {
				default: null,
				":hover:not([data-playing], [open])": "calc(var(--side) * 0.4)",
			},
		},
	},
	turntable: { "--way": "2.25rem", "--key": "rgb(212 60 51)", "--on-key": "var(--ink)" },
	// Spotify: its green, its near-black, and the code its app reads from a screen.
	code: { "--key": "rgb(30 215 96)", backgroundColor: "rgb(18 18 18)" },
	// SoundCloud: the song itself, from its beginning to its end.
	wave: { "--key": "rgb(255 85 0)", "--on-key": "var(--ink)" },
	// Deezer: its heart.
	heart: {
		"--key": "rgb(162 56 255)",
		"--on-key": "var(--ink)",
		backgroundColor: "rgb(15 11 22)",
		backgroundImage:
			"radial-gradient(120% 160% at 90% 130%, rgb(162 56 255 / 0.75), transparent 60%)",
	},
	// TIDAL: black, and set in capitals.
	black: {
		"--side": { default: "9.5rem", [PHONE]: "7.5rem" },
		backgroundColor: "rgb(0 0 0)",
	},
	tape: {
		"--box": { default: "calc(var(--side) * 1.55)", [PHONE]: "calc(var(--side) * 1.4)" },
		"--key": "rgb(80 0 255)",
		"--on-key": "var(--ink)",
	},
	// 小宇宙, a small universe: the cover is a planet in it.
	planet: { "--box": "calc(var(--side) * 1.3)" },
	// Steam: a box in its library, which turns to whoever points at it.
	game: {
		"--box": { default: "calc(var(--side) * 460 / 215)", [PHONE]: "100%" },
		backgroundImage: "linear-gradient(100deg, rgb(23 29 37), rgb(42 71 94) 70%, rgb(47 110 150))",
		gridTemplateColumns: {
			default: `${BESIDE} minmax(0, 1fr) auto`,
			[PHONE]: "minmax(0, 1fr) auto",
		},
		gap: { default: "0 1.25rem", [PHONE]: "0.75rem 1rem" },
	},
});

const sleeves = stylex.create({
	code: { borderRadius: "0.25rem" },
	cd: {
		borderWidth: "1px 1px 1px 0.5rem",
		borderStyle: "solid",
		borderColor:
			"rgb(150 155 170 / 0.5) rgb(150 155 170 / 0.5) rgb(150 155 170 / 0.5) rgb(150 155 170 / 0.35)",
		borderRadius: "0.1875rem",
		backgroundClip: "padding-box",
	},
	heart: { borderRadius: "1rem" },
	black: { borderRadius: 0 },
	planet: {
		placeSelf: "center",
		inlineSize: "auto",
		blockSize: "86%",
		aspectRatio: 1,
		borderRadius: "50%",
		boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.1), 0 0 2rem rgb(120 190 255 / 0.35)",
	},
	game: {
		borderRadius: "0.25rem",
		transform: {
			default: null,
			[MOUSE]: {
				default: null,
				[stylex.when.ancestor(":hover", panelMark)]:
					"perspective(40rem) rotateX(5deg) rotateY(-11deg) scale(1.03)",
			},
		},
		transitionProperty: { default: "transform", [STILL]: "none" },
		transitionDuration: "900ms",
		transitionTimingFunction: "var(--ease-out)",
	},
});

const ring = {
	content: '""',
	gridArea: "1 / 1",
	alignSelf: "center",
	blockSize: "32%",
	borderWidth: "2px",
	borderStyle: "solid",
	borderColor: "light-dark(rgb(74 140 226 / 0.8), rgb(170 215 255 / 0.75))",
	borderRadius: "50%",
	rotate: "-18deg",
} as const;

const covers = stylex.create({
	// Its ring goes behind it, and in front.
	planet: {
		"::before": ring,
		"::after": { ...ring, zIndex: 2, clipPath: "inset(50% -1rem -1rem)" },
	},
	game: {
		gridColumn: { default: null, [PHONE]: "1 / -1" },
		blockSize: { default: "var(--side)", [PHONE]: "auto" },
		aspectRatio: { default: null, [PHONE]: "460 / 215" },
	},
});

const parts = stylex.create({
	codeAir: {
		filter: "blur(3rem) saturate(1.8) brightness(0.55)",
		maskImage: "linear-gradient(rgb(0 0 0), rgb(0 0 0 / 0.25))",
	},
	// Nothing between the code and the card, or its black would stay black.
	codeWords: { translate: "none" },
	scan: {
		inlineSize: "12rem",
		maxInlineSize: "100%",
		blockSize: "auto",
		maxBlockSize: "none",
		aspectRatio: 4,
		margin: "0.125rem 0 0 -0.6rem",
		borderRadius: 0,
		objectFit: "cover",
		cursor: "inherit",
		mixBlendMode: "screen",
	},
	wave: {
		inlineSize: "100%",
		blockSize: "2.75rem",
		marginBlockStart: "0.375rem",
		fill: "var(--key)",
	},
	heartKey: {
		inlineSize: "3.5rem",
		blockSize: "3.5rem",
		borderRadius: 0,
		clipPath:
			'path("M28 52C12 40 3 31 3 19A13 13 0 0 1 28 13 13 13 0 0 1 53 19C53 31 44 40 28 52Z")',
	},
	blackRow: { padding: "0 2rem 0 0" },
	capitals: { letterSpacing: "0.08em", textTransform: "uppercase" },
	blackTitle: { fontSize: { default: "1.0625rem", [PHONE]: "1.125rem" } },
	blackKey: { inlineSize: "2.5rem", blockSize: "2.5rem", borderRadius: 0, rotate: "45deg" },
	blackSign: { rotate: "-45deg" },
	gameWords: {
		gridColumn: { default: 2, [PHONE]: "auto" },
		gridRow: { default: null, [PHONE]: 2 },
	},
	gameOut: { gridArea: { default: "1 / 3", [PHONE]: "2 / auto" } },
	gameInk: { color: "rgb(120 205 250)" },
});

const ROOTS: Partial<Record<Look, Wear>> = {
	turntable: roots.turntable,
	code: roots.code,
	wave: roots.wave,
	heart: roots.heart,
	black: roots.black,
	tape: roots.tape,
	planet: roots.planet,
	game: roots.game,
};
const SLEEVES: Partial<Record<Look, Wear>> = sleeves;
const COVERS: Partial<Record<Look, Wear>> = covers;

/** What each part of a card wears, for the site it is of. */
export function songLook(look: Look, { isSleeved = false } = {}) {
	const isBlack = look === "black";
	const isGame = look === "game";
	return {
		root: [ROOTS[look], isSleeved && ["record", "cd"].includes(look) && roots.sleeved],
		row: [isBlack && parts.blackRow],
		cover: [COVERS[look]],
		sleeve: [SLEEVES[look]],
		air: [look === "code" && parts.codeAir],
		words: [look === "code" && parts.codeWords, isGame && parts.gameWords],
		site: [isBlack && parts.capitals, isGame && parts.gameInk],
		title: [isBlack && parts.capitals, isBlack && parts.blackTitle],
		key: [look === "heart" && parts.heartKey, isBlack && parts.blackKey],
		sign: [isBlack && parts.blackSign],
		out: [isGame && parts.gameOut, isGame && parts.gameInk],
		scan: parts.scan,
		wave: parts.wave,
	};
}
