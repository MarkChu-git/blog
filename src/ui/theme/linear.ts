/**
 * Linear theme for Astryx. This is the single source of truth for colour,
 * type, radius and motion across the site: StyleX styles read these tokens
 * through `@astryxdesign/core/theme/tokens.stylex`, and the few legacy CSS
 * variables EmDash's own components expect are aliased to them in
 * src/styles/global.css.
 *
 * Rebuild after every edit:  bun run theme:build
 */
import { defineTheme } from "@astryxdesign/core/theme";

export const linearTheme = defineTheme({
	name: "linear",

	typography: {
		scale: { base: 16, ratio: 1.2 },
		// Inter is loaded by Astro's font pipeline (astro.config.ts) and exposed
		// as --font-body / --font-mono; the tokens below point at those.
		body: { family: "Inter", fallbacks: "system-ui, -apple-system, sans-serif" },
		heading: { weight: "semibold", weights: { 1: "semibold", 2: "semibold" } },
		code: { family: "JetBrains Mono", fallbacks: "ui-monospace, monospace" },
	},

	// Linear is crisp: small radii, no pills except tags.
	radius: { base: 4, multiplier: 1.5 },

	// Short and quiet.
	motion: { fast: 100, medium: 200, slow: 400, ratio: 0.75 },

	tokens: {
		"--font-family-body": "var(--font-body, Inter), system-ui, sans-serif",
		"--font-family-heading": "var(--font-body, Inter), system-ui, sans-serif",
		"--font-family-code": "var(--font-mono, 'JetBrains Mono'), ui-monospace, monospace",

		// Canvas and panels: pure white / near-black, panels one step off.
		"--color-background-body": ["#ffffff", "#08090a"],
		"--color-background-surface": ["#fafafa", "#0f1011"],
		"--color-background-card": ["#ffffff", "#141516"],
		"--color-background-popover": ["#ffffff", "#1a1b1e"],
		"--color-background-muted": ["#f4f5f6", "#141516"],

		// Ink: three quiet greys.
		"--color-text-primary": ["#1b1c1e", "#f7f8f8"],
		"--color-text-secondary": ["#52555b", "#d0d6e0"],
		// Used for meta text (dates, labels) too, so it must clear 4.5:1 on both surfaces.
		"--color-text-disabled": ["#656a73", "#8a8f98"],
		"--color-icon-primary": ["#1b1c1e", "#f7f8f8"],
		"--color-icon-secondary": ["#62666d", "#8a8f98"],

		// Hairlines, not fills.
		"--color-border": ["#e3e4e6", "#23252a"],
		"--color-border-emphasized": ["#d0d2d6", "#34363c"],
		"--color-border-control": ["#d0d2d6", "#34363c"],

		// One accent: Linear indigo.
		"--color-accent": ["#5e6ad2", "#7c87f3"],
		"--color-on-accent": ["#ffffff", "#08090a"],
		"--color-text-accent": ["#4a55c0", "#9aa3ff"],
		"--color-icon-accent": ["#5e6ad2", "#9aa3ff"],
		"--color-accent-muted": ["#5e6ad21f", "#7c87f326"],
		"--focus-outline-color": "var(--color-accent)",

		"--shadow-low": "0 1px 2px light-dark(#0000001a, #00000066)",
		"--shadow-high": "0 16px 48px light-dark(#00000026, #00000099)",
	},
});
