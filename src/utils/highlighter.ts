/**
 * Shared Shiki highlighter (singleton).
 *
 * Uses the JavaScript regex engine instead of the default Oniguruma WASM engine so it runs
 * everywhere, including Cloudflare Workers. Themes are emitted as CSS variables (--shiki-light /
 * --shiki-dark); the actual light/dark switch happens in CSS (see theme.css).
 */
import { createHighlighter, type Highlighter } from "shiki";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

const LANGS = [
	"ts",
	"tsx",
	"js",
	"jsx",
	"json",
	"jsonc",
	"bash",
	"shell",
	"css",
	"html",
	"python",
	"go",
	"rust",
	"yaml",
	"toml",
	"md",
	"mdx",
	"sql",
	"diff",
	"astro",
	"vue",
	"svelte",
	"graphql",
	"dockerfile",
	"ini",
] as const;

let promise: Promise<Highlighter> | null = null;

export function getHighlighter(): Promise<Highlighter> {
	promise ??= createHighlighter({
		themes: ["github-light-high-contrast", "github-dark-high-contrast"],
		langs: [...LANGS],
		engine: createJavaScriptRegexEngine(),
	});
	return promise;
}

const ALIASES = new Map([
	["plain", "text"],
	["plaintext", "text"],
	["txt", "text"],
	["sh", "bash"],
	["zsh", "bash"],
	["shellscript", "bash"],
	["typescript", "ts"],
	["javascript", "js"],
	["markdown", "md"],
	["py", "python"],
	["yml", "yaml"],
	["docker", "dockerfile"],
]);

/** The one spelling this site uses for a language: "TypeScript" and "ts" are both "ts". */
export function canonicalLanguage(language: string): string {
	const lang = language.toLowerCase();
	return ALIASES.get(lang) ?? lang;
}

/** Resolve an editor-provided language string to a loaded grammar. */
export function resolveLanguage(highlighter: Highlighter, language?: string): string {
	const resolved = canonicalLanguage(language ?? "text");
	if (resolved === "text") {
		return "text";
	}
	return highlighter.getLoadedLanguages().includes(resolved) ? resolved : "text";
}
