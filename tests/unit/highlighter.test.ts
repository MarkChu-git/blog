import type { Highlighter } from "shiki";
import { describe, expect, it, vi } from "vite-plus/test";

import { getHighlighter, resolveLanguage } from "../../src/utils/highlighter";

const LOADED = ["ts", "tsx", "js", "bash", "python", "yaml", "md", "dockerfile", "css", "json"];

/** The only surface resolveLanguage touches. */
const fake = (loaded: string[] = LOADED) =>
	({ getLoadedLanguages: () => loaded }) as unknown as Highlighter;

describe("resolveLanguage: names and aliases", () => {
	it("keeps a loaded language, matching case-insensitively", () => {
		for (const name of ["ts", "tsx", "js", "bash", "python", "css", "json"]) {
			expect(resolveLanguage(fake(), name), `[${name}]`).toBe(name);
		}
		const upper: [string, string][] = [
			["TS", "ts"],
			["TypeScript", "ts"],
			["BASH", "bash"],
			["Python", "python"],
			["YAML", "yaml"],
		];
		for (const [input, expected] of upper) {
			expect(resolveLanguage(fake(), input), `[${input}]`).toBe(expected);
		}
	});

	it("maps editor aliases onto loaded grammars", () => {
		const aliases: [string, string][] = [
			["sh", "bash"],
			["zsh", "bash"],
			["shellscript", "bash"],
			["typescript", "ts"],
			["javascript", "js"],
			["markdown", "md"],
			["py", "python"],
			["yml", "yaml"],
			["docker", "dockerfile"],
		];
		for (const [alias, expected] of aliases) {
			expect(resolveLanguage(fake(), alias), `[${alias}]`).toBe(expected);
		}
	});

	it("maps every plain-text spelling to text", () => {
		for (const alias of ["plain", "plaintext", "txt", "text", "TXT", "PlainText"]) {
			expect(resolveLanguage(fake(), alias), `[${alias}]`).toBe("text");
		}
	});
});

describe("resolveLanguage: fallbacks to text", () => {
	it("falls back to text for missing, unknown and unloaded languages", () => {
		const inputs = [
			undefined,
			"",
			"brainfuck",
			"rust",
			"ts-but-not-really",
			"type script",
			"日本語",
		];
		for (const input of inputs) {
			expect(resolveLanguage(fake(), input), `[${String(input)}]`).toBe("text");
		}
	});

	it("survives a very long name and Object.prototype keys", () => {
		for (const input of [
			"x".repeat(10_000),
			"constructor",
			"toString",
			"__proto__",
			"hasOwnProperty",
		]) {
			expect(resolveLanguage(fake(), input), `[${input.slice(0, 20)}]`).toBe("text");
		}
	});

	it("falls back to text when an alias points at a language that is not loaded", () => {
		expect(resolveLanguage(fake(["ts"]), "sh")).toBe("text");
		expect(resolveLanguage(fake(["ts"]), "py")).toBe("text");
	});

	it("falls back to text for everything when nothing is loaded", () => {
		expect(resolveLanguage(fake([]), "ts")).toBe("text");
		expect(resolveLanguage(fake([]), "bash")).toBe("text");
	});

	it("never asks the highlighter for plain text", () => {
		const throwing = {
			getLoadedLanguages: () => {
				throw new Error("must not be called");
			},
		} as unknown as Highlighter;
		expect(resolveLanguage(throwing, "txt")).toBe("text");
		expect(resolveLanguage(throwing)).toBe("text");
	});
});

describe("getHighlighter (real Shiki, JavaScript regex engine)", () => {
	it("is a singleton", () => {
		expect(getHighlighter()).toBe(getHighlighter());
	});

	it("knows every language that has a name here, and both palettes, from its first use on", async () => {
		// The one of the other tests was made before this one began.
		vi.resetModules();
		const fresh = await import("../../src/utils/highlighter");
		const hl = await fresh.getHighlighter();
		expect(hl.getLoadedThemes().toSorted()).toStrictEqual(["cat-dark", "cat-light"]);
		const names =
			"ts tsx js jsx json jsonc bash shell css html python go rust yaml toml md mdx sql diff astro vue svelte graphql dockerfile ini";
		for (const name of names.split(" ")) {
			expect(fresh.resolveLanguage(hl, name), `[${name}]`).toBe(name);
		}
	});

	it("loads every language the site documents", async () => {
		const hl = await getHighlighter();
		const loaded = hl.getLoadedLanguages();
		for (const lang of [
			"ts",
			"tsx",
			"bash",
			"css",
			"html",
			"python",
			"go",
			"rust",
			"astro",
			"sql",
		]) {
			expect(loaded, `[${lang}]`).toContain(lang);
		}
	});

	it("resolves editor aliases against the real grammar set", async () => {
		const hl = await getHighlighter();
		expect(resolveLanguage(hl, "typescript")).toBe("ts");
		expect(resolveLanguage(hl, "sh")).toBe("bash");
		expect(resolveLanguage(hl, "yml")).toBe("yaml");
		expect(resolveLanguage(hl, "docker")).toBe("dockerfile");
		expect(resolveLanguage(hl, "cobol")).toBe("text");
	});

	it("emits both palettes as CSS variables, as the code block expects", async () => {
		const hl = await getHighlighter();
		const html = hl.codeToHtml("const x: number = 1;", {
			lang: resolveLanguage(hl, "ts"),
			themes: { light: "cat-light", dark: "cat-dark" },
			defaultColor: false,
		});
		expect(html).toContain("--shiki-light");
		expect(html).toContain("--shiki-dark");
		expect(html).toContain("const");
	});

	it("escapes HTML in highlighted code", async () => {
		const hl = await getHighlighter();
		const html = hl.codeToHtml("<script>alert(1)</script>", {
			lang: "text",
			themes: { light: "cat-light", dark: "cat-dark" },
			defaultColor: false,
		});
		expect(html).not.toContain("<script>");
		expect(html).toContain("&#x3C;script>");
	});
});
