import { describe, expect, it } from "vite-plus/test";

import { describeLanguage } from "../../src/utils/languages";

describe("describeLanguage", () => {
	it.each([
		["ts", "TypeScript"],
		["TypeScript", "TypeScript"],
		["py", "Python"],
		["zsh", "Bash"],
		["yml", "YAML"],
	])("calls %s %s", (language, name) => {
		const found = describeLanguage(language);
		expect(found.name).toBe(name);
		expect(found.logo?.path).toMatch(/^M/iu);
	});

	it.each([
		["ts", "TypeScript", "#3178C6", "0 0 24 24", 14, 14],
		["js", "JavaScript", "#F7DF1E", "0 0 24 24", 14, 14],
		["tsx", "TSX", "#61DAFB", "0 1.32 24 21.35", 16.7, 14.8],
		["jsx", "JSX", "#61DAFB", "0 1.32 24 21.35", 16.7, 14.8],
		["json", "JSON", "currentColor", "0 0 24 24", 14.7, 14.7],
		["jsonc", "JSON", "currentColor", "0 0 24 24", 14.7, 14.7],
		["bash", "Bash", "#4EAA25", "1.5 0 21 24", 14.4, 16.5],
		["shell", "Shell", "#4EAA25", "1.5 0 21 24", 14.4, 16.5],
		["css", "CSS", "#663399", "0 0 24 24", 14, 14],
		["html", "HTML", "#E34F26", "1.5 0 21 24", 13.8, 15.8],
		["python", "Python", "#3776AB", "0 0 24 24", 14.7, 14.7],
		["go", "Go", "#00ADD8", "0 7.53 24 8.95", 20, 7.5],
		["rust", "Rust", "currentColor", "0 0 24 24", 15.1, 15.1],
		["yaml", "YAML", "#CB171E", "0 0.97 24 22.05", 16.2, 14.9],
		["toml", "TOML", "#9C4121", "0 0 24 24", 15.5, 15.5],
		["md", "Markdown", "currentColor", "0 4.6 24 14.8", 18.1, 11.2],
		["mdx", "MDX", "currentColor", "0 7.13 24 9.75", 20, 8.1],
		["astro", "Astro", "#BC52EE", "2.4 0 19.2 24", 13.2, 16.5],
		["vue", "Vue", "#4FC08D", "0 1.6 24 20.77", 16.9, 14.6],
		["svelte", "Svelte", "#FF3E00", "2.02 0 19.95 24", 13.7, 16.5],
		["graphql", "GraphQL", "#E10098", "1.32 0 21.35 24", 14.7, 16.5],
		["dockerfile", "Dockerfile", "#6172FF", "0 5 24 14", 18.6, 10.9],
	])(
		"shows %s as %s, its mark cut to its ink and as large as it looks",
		(language, name, color, viewBox, width, height) => {
			const found = describeLanguage(language);
			expect(found.name).toBe(name);
			expect(found.logo).toMatchObject({ color, viewBox, width, height });
		},
	);

	it.each([
		["sql", "SQL"],
		["diff", "Diff"],
		["ini", "INI"],
		["text", "Text"],
		["plain", "Text"],
		["plaintext", "Text"],
		["TXT", "Text"],
	])("has only a name for %s: %s", (language, name) => {
		expect(describeLanguage(language)).toStrictEqual({ name });
	});

	it("fills the letters cut out of a square mark, and only those", () => {
		const letters = ["ts", "js", "css", "html", "go"].map(
			(language) => describeLanguage(language).logo?.letters,
		);
		expect(letters).toStrictEqual(["white", "black", "white", undefined, undefined]);
	});

	it("uses the official colour, and white letters, for TypeScript", () => {
		expect(describeLanguage("ts").logo).toMatchObject({ color: "#3178C6", letters: "white" });
	});

	it("draws officially black marks in the text colour, so they show on a dark page", () => {
		for (const language of ["json", "md", "mdx", "rust"]) {
			expect(describeLanguage(language).logo?.color).toBe("currentColor");
		}
	});

	it("gives a mark in thin lines more room than a full square, within the header", () => {
		const square = describeLanguage("ts").logo;
		const atom = describeLanguage("tsx").logo;
		const wide = describeLanguage("go").logo;
		expect(square).toMatchObject({ viewBox: "0 0 24 24", width: 14, height: 14 });
		expect(atom?.width).toBeGreaterThan(14);
		expect(atom?.height).toBeLessThanOrEqual(16.5);
		expect(wide?.width).toBeLessThanOrEqual(20);
	});

	it("keeps an unknown name as it was written", () => {
		expect(describeLanguage("Klingon")).toStrictEqual({ name: "Klingon" });
		expect(describeLanguage("constructor")).toStrictEqual({ name: "constructor" });
	});
});
