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
}

export interface Language {
	name: string;
	logo?: LanguageLogo;
}

const mark = (icon: { path: string; hex: string }, letters?: string): LanguageLogo => ({
	path: icon.path,
	color: `#${icon.hex}`,
	letters,
});
const black = (icon: { path: string }): LanguageLogo => ({
	path: icon.path,
	color: "currentColor",
});

const LANGUAGES = new Map<string, Language>([
	["ts", { name: "TypeScript", logo: mark(siTypescript, "white") }],
	["js", { name: "JavaScript", logo: mark(siJavascript, "black") }],
	["tsx", { name: "TSX", logo: mark(siReact) }],
	["jsx", { name: "JSX", logo: mark(siReact) }],
	["json", { name: "JSON", logo: black(siJson) }],
	["jsonc", { name: "JSON", logo: black(siJson) }],
	["bash", { name: "Bash", logo: mark(siGnubash) }],
	["shell", { name: "Shell", logo: mark(siGnubash) }],
	["css", { name: "CSS", logo: mark(siCss, "white") }],
	["html", { name: "HTML", logo: mark(siHtml5) }],
	["python", { name: "Python", logo: mark(siPython) }],
	["go", { name: "Go", logo: mark(siGo) }],
	["rust", { name: "Rust", logo: black(siRust) }],
	["yaml", { name: "YAML", logo: mark(siYaml) }],
	["toml", { name: "TOML", logo: mark(siToml) }],
	["md", { name: "Markdown", logo: black(siMarkdown) }],
	["mdx", { name: "MDX", logo: black(siMdx) }],
	["sql", { name: "SQL" }],
	["diff", { name: "Diff" }],
	["astro", { name: "Astro", logo: mark(siAstro) }],
	["vue", { name: "Vue", logo: mark(siVuedotjs) }],
	["svelte", { name: "Svelte", logo: mark(siSvelte) }],
	["graphql", { name: "GraphQL", logo: mark(siGraphql) }],
	["dockerfile", { name: "Dockerfile", logo: mark(siDocker) }],
	["ini", { name: "INI" }],
	["text", { name: "Text" }],
]);

/** A language nobody listed keeps the name the writer gave it. */
export function describeLanguage(language: string): Language {
	return LANGUAGES.get(canonicalLanguage(language)) ?? { name: language };
}
