/**
 * What a code block calls its language, and the language's own logo.
 *
 * The marks and their colours come from Simple Icons (CC0). They are rendered on the server, so
 * only the one a block needs reaches the page.
 */
import {
	siAstro,
	siCss,
	siDocker,
	siGnubash,
	siGo,
	siGraphql,
	siHtml5,
	siJavascript,
	siJson,
	siMarkdown,
	siMdx,
	siPython,
	siReact,
	siRust,
	siSvelte,
	siToml,
	siTypescript,
	siVuedotjs,
	siYaml,
} from "simple-icons";

import { canonicalLanguage } from "./highlighter";

export interface LanguageLogo {
	path: string;
	/** The brand's colour, or the text colour for the marks that are officially black. */
	color: string;
	/** What shows through the letters cut out of a square logo. */
	letters?: string;
	/** The mark without the empty space around it, so that its edge can stand on a line. */
	viewBox: string;
	/** Pixels, beside a label of 13px. */
	width: number;
	height: number;
}

export interface Language {
	name: string;
	logo?: LanguageLogo;
}

/** Where the ink of a mark is in its 24 by 24 square, and how much of that box it fills (0 to 1). */
type Ink = [x: number, y: number, width: number, height: number, fill: number];

/**
 * In boxes of one size a full square looks larger than a drawing in thin lines, and a wide mark
 * looks smallest of all. So each gets the area of a square of 14px, and up to a quarter more the
 * less of it is filled, as far as the header has room.
 */
const measure = ([x, y, width, height, fill]: Ink) => {
	const area = 14 * 14 * (1 + (0.85 - fill) / 2);
	const scale = Math.min(Math.sqrt(area / (width * height)), 20 / width, 16.5 / height);
	const round = (value: number) => Math.round(value * scale * 10) / 10;
	return { viewBox: `${x} ${y} ${width} ${height}`, width: round(width), height: round(height) };
};

const mark = (icon: { path: string; hex: string }, ink: Ink, letters?: string): LanguageLogo => ({
	path: icon.path,
	color: `#${icon.hex}`,
	letters,
	...measure(ink),
});
const black = (icon: { path: string }, ink: Ink): LanguageLogo => ({
	path: icon.path,
	color: "currentColor",
	...measure(ink),
});

const SQUARE: Ink = [0, 0, 24, 24, 0.85];
const RING: Ink = [0, 0, 24, 24, 0.63];
const ATOM: Ink = [0, 1.32, 24, 21.35, 0.33];
const SHELL: Ink = [1.5, 0, 21, 24, 0.3];

const LANGUAGES = new Map<string, Language>([
	["ts", { name: "TypeScript", logo: mark(siTypescript, SQUARE, "white") }],
	["js", { name: "JavaScript", logo: mark(siJavascript, SQUARE, "black") }],
	["tsx", { name: "TSX", logo: mark(siReact, ATOM) }],
	["jsx", { name: "JSX", logo: mark(siReact, ATOM) }],
	["json", { name: "JSON", logo: black(siJson, RING) }],
	["jsonc", { name: "JSON", logo: black(siJson, RING) }],
	["bash", { name: "Bash", logo: mark(siGnubash, SHELL) }],
	["shell", { name: "Shell", logo: mark(siGnubash, SHELL) }],
	["css", { name: "CSS", logo: mark(siCss, SQUARE, "white") }],
	["html", { name: "HTML", logo: mark(siHtml5, [1.5, 0, 21, 24, 0.63]) }],
	["python", { name: "Python", logo: mark(siPython, RING) }],
	["go", { name: "Go", logo: mark(siGo, [0, 7.53, 24, 8.95, 0.48]) }],
	["rust", { name: "Rust", logo: black(siRust, [0, 0, 24, 24, 0.52]) }],
	["yaml", { name: "YAML", logo: mark(siYaml, [0, 0.97, 24, 22.05, 0.38]) }],
	["toml", { name: "TOML", logo: mark(siToml, [0, 0, 24, 24, 0.41]) }],
	["md", { name: "Markdown", logo: black(siMarkdown, [0, 4.6, 24, 14.8, 0.78]) }],
	["mdx", { name: "MDX", logo: black(siMdx, [0, 7.13, 24, 9.75, 0.82]) }],
	["sql", { name: "SQL" }],
	["diff", { name: "Diff" }],
	["astro", { name: "Astro", logo: mark(siAstro, [2.4, 0, 19.2, 24, 0.42]) }],
	["vue", { name: "Vue", logo: mark(siVuedotjs, [0, 1.6, 24, 20.77, 0.34]) }],
	["svelte", { name: "Svelte", logo: mark(siSvelte, [2.02, 0, 19.95, 24, 0.49]) }],
	["graphql", { name: "GraphQL", logo: mark(siGraphql, [1.32, 0, 21.35, 24, 0.31]) }],
	["dockerfile", { name: "Dockerfile", logo: mark(siDocker, [0, 5, 24, 14, 0.78]) }],
	["ini", { name: "INI" }],
	["text", { name: "Text" }],
]);

/** A language nobody listed keeps the name the writer gave it. */
export function describeLanguage(language: string): Language {
	return LANGUAGES.get(canonicalLanguage(language)) ?? { name: language };
}
