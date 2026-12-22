import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { CHINESE_WEIGHTS, matchWeights } from "../../config/chinese-font";

const css = readFileSync("node_modules/@fontsource-variable/noto-sans-sc/wght.css", "utf8");
const count = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].length;

describe("the weights of the Chinese font", () => {
	const matched = matchWeights(css);
	const rules = count(css, /@font-face/gu);

	it("offers every piece of the font once in each weight, and in no other", () => {
		expect(rules).toBeGreaterThan(50);
		expect(count(matched, /@font-face/gu)).toBe(rules * CHINESE_WEIGHTS.length);
		for (const weight of CHINESE_WEIGHTS) {
			expect(count(matched, new RegExp(`font-weight: ${weight};`, "gu"))).toBe(rules);
		}
	});

	it("keeps the font in files of its own, which the weights share", () => {
		expect(count(matched, /\.woff2\?no-inline\)/gu)).toBe(rules * CHINESE_WEIGHTS.length);
	});

	it("leaves anything else in a stylesheet alone", () => {
		expect(matchWeights("a { font-weight: 100 }")).toBe("a { font-weight: 100 }");
	});
});
