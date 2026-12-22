/**
 * The site's theme for Astryx: the single source of truth for colour, type, radius and motion.
 * StyleX styles read these tokens through `@astryxdesign/core/theme/tokens.stylex`, and the few
 * legacy CSS variables EmDash's own components expect are aliased to them in src/styles/global.css.
 *
 * The canvas is a cool, almost neutral white or black, and depth comes from light: hairlines, a lit
 * upper edge, soft layered shadows. Colour is saved for one thing, the pink nose of the painted cat
 * in public/favicon.png.
 *
 * Rebuild after every edit:  bun run theme:build
 */
import { defineTheme } from "@astryxdesign/core/theme";

export const catTheme = defineTheme({
	name: "cat",

	typography: {
		scale: { base: 16, ratio: 1.2 },
		// Loaded by Astro's font pipeline (astro.config.ts) and exposed as --font-body and
		// --font-mono; the tokens below point at those.
		body: { family: "Geist", fallbacks: "system-ui, -apple-system, sans-serif" },
		heading: { weight: "semibold", weights: { 1: "semibold", 2: "semibold" } },
		code: { family: "Geist Mono", fallbacks: "ui-monospace, monospace" },
	},

	// Crisp: 4 / 8 / 12px, no pills.
	radius: { base: 4, multiplier: 1 },

	// Short and quiet.
	motion: { fast: 100, medium: 200, slow: 400, ratio: 0.75 },

	components: {
		// The one solid button on a page is ink on the canvas; pink stays a mark, never a call to action.
		button: {
			// The button's own styles win over plain properties here, so its colours are swapped instead.
			"variant:primary": {
				"--color-accent": "var(--color-text-primary)",
				"--color-on-accent": "var(--color-background-body)",
				color: "var(--color-background-body)",
			},
		},
		// Astryx paints a square-cornered box behind a pressed link. Here a link answers a press by
		// dimming instead (global.css, "Pressed").
		link: { base: { "--color-overlay-pressed": "transparent" } },
		// The hint sits in the masthead of every page: the text font, so it does not fetch the code one.
		kbd: {
			base: {
				fontFamily: "var(--font-family-body)",
				fontWeight: "var(--font-weight-medium)",
			},
		},
		// The command palette floats a step above the page, with a hairline of its own.
		dialog: {
			base: {
				"--color-background-surface": "var(--color-background-popover)",
				"--shadow-high":
					"0 0 0 1px var(--color-border-emphasized), 0 2px 4px light-dark(#0f10180a, #00000066), 0 24px 64px -8px light-dark(#0f101833, #000000b3)",
			},
		},
		// Large type is set tight.
		heading: {
			"type:display-1": { letterSpacing: "calc(var(--tracking) * -0.04em)" },
			"type:display-2": { letterSpacing: "calc(var(--tracking) * -0.036em)" },
			"type:display-3": { letterSpacing: "calc(var(--tracking) * -0.03em)" },
			"level:2": { letterSpacing: "calc(var(--tracking) * -0.018em)" },
			"level:3": { letterSpacing: "calc(var(--tracking) * -0.012em)" },
		},
	},

	tokens: {
		"--font-family-body": "var(--font-body, Geist), system-ui, sans-serif",
		"--font-family-heading": "var(--font-body, Geist), system-ui, sans-serif",
		"--font-family-code": "var(--font-mono, 'Geist Mono'), ui-monospace, monospace",

		// The variable font has the weights between the usual ones; these two read as crisp, not bold.
		"--font-weight-medium": "var(--weight-medium, 510)",
		"--font-weight-semibold": "var(--weight-semibold, 570)",

		// Canvas and panels, each one step nearer to the light.
		"--color-background-body": ["#fbfbfd", "#08090c"],
		"--color-background-surface": ["#f5f5f8", "#0d0e12"],
		"--color-background-card": ["#ffffff", "#101116"],
		"--color-background-popover": ["#ffffff", "#16171d"],
		"--color-background-muted": ["#f1f1f5", "#14151b"],

		// Ink: three steps.
		"--color-text-primary": ["#15161c", "#f7f8f8"],
		"--color-text-secondary": ["#4c4f5a", "#b1b4be"],
		// Used for meta text (dates, labels) too, so it must clear 4.5:1 on every surface.
		"--color-text-disabled": ["#636672", "#8b8e9a"],
		"--color-icon-primary": ["#15161c", "#f7f8f8"],
		"--color-icon-secondary": ["#636672", "#8b8e9a"],

		// Chips and quiet buttons.
		"--color-neutral": ["#ececf1", "#1b1c23"],

		// Hairlines.
		"--color-border": ["#e4e4ea", "#1f2027"],
		"--color-border-emphasized": ["#d0d1d9", "#32343e"],
		"--color-border-control": ["#d0d1d9", "#32343e"],

		// One accent: the nose. As text it is darkened (or lightened) until it is readable.
		"--color-accent": ["#f0808d", "#f5909b"],
		"--color-on-accent": ["#15161c", "#15161c"],
		"--color-text-accent": ["#b02f49", "#ffa9b2"],
		"--color-icon-accent": ["#cb4a60", "#f5909b"],
		"--color-accent-muted": ["#f0808d2b", "#f5909b26"],
		"--focus-outline-color": "var(--color-icon-accent)",

		// One fluid scale for titles: list pages, then articles and projects. The rem half of each sum
		// is large enough for the title to follow when a reader doubles their text size.
		"--text-display-2-size": "calc(var(--title-scale) * clamp(2.375rem, 1.75rem + 2.6vw, 4rem))",
		"--text-display-2-leading": "var(--title-leading, 1.04)",
		"--text-display-3-size": "clamp(1.375rem, 1.3rem + 0.35vw, 1.625rem)",
		"--text-display-3-leading": "1.2",
		// "large" is for introductions, which are prose and not headings.
		"--text-large-size": "clamp(1.125rem, 1.06rem + 0.3vw, 1.25rem)",
		"--text-large-weight": "var(--font-weight-normal)",
		"--text-large-leading": "1.55",

		"--shadow-low": "0 1px 2px light-dark(#0f101814, #00000080)",
		"--shadow-high":
			"0 2px 4px light-dark(#0f10180a, #00000066), 0 24px 64px -8px light-dark(#0f101833, #000000b3)",
	},
});
