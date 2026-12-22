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
