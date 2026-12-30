import { existsSync } from "node:fs";

import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { subsetsFor } from "../../src/features/share/fonts";
import {
	CARD,
	pick,
	PLACES,
	toPixels,
	WALLS,
	type Companion,
} from "../../src/features/share/places";
import { words } from "../../src/features/share/title";
import { cardPath, hasPages } from "../../src/inkstone/addresses";

const COMPANIONS: Companion[] = ["cat", "picture"];

describe("the places on a share card", () => {
	it("are whole on the card, side by side, and in the middle of it", () => {
		for (const companion of COMPANIONS) {
			const title = toPixels(PLACES[companion].title, 0);
			const beside = toPixels(PLACES[companion].beside, 0);
			expect(title.left).toBeGreaterThan(0);
			expect(title.left + title.width).toBeCloseTo(beside.left);
			expect(CARD.width - beside.left - beside.width).toBeCloseTo(title.left);
			for (const { top, height } of [title, beside]) {
				expect(top).toBeGreaterThan(0);
				expect(top + height).toBeLessThan(CARD.height);
			}
		}
	});

	it("has a rendered wall for every seed (bun scripts/share-walls.ts)", () => {
		for (const companion of COMPANIONS) {
			for (const i of WALLS[companion].keys()) {
				expect(existsSync(`src/features/share/walls/${companion}-${i + 1}.webp`)).toBe(true);
			}
			expect(
				existsSync(`src/features/share/walls/${companion}-${WALLS[companion].length + 1}.webp`),
			).toBe(false);
		}
	});

	it("gives a name the same wall every time, whatever the name is", async () => {
		await fc.assert(
			fc.property(fc.string({ unit: "grapheme" }), fc.integer({ min: 1, max: 9 }), (name, n) => {
				expect(pick(name, n)).toBe(pick(name, n));
				expect([...Array.from({ length: n }).keys()]).toContain(pick(name, n));
			}),
		);
	});
});

describe("a title in words", () => {
	it("leaves a title without Chinese alone", () => {
		expect(words("Small Tools, Big Impact")).toBe("Small Tools, Big Impact");
		expect(words("")).toBe("");
	});

	it("can break between Chinese words, never inside one or before a comma", () => {
		const lines = words("在限制中做设计，也做《工具》").split("\u200B");
		expect(lines).toContain("限制");
		expect(lines).toContain("设计，");
		expect(lines).toContain("《工具》");
	});

	it.each([
		["限制设计", "限制\u200B设计"],
		["圆周率是3.14", "圆周\u200B率\u200B是\u200B3.14"],
		["A how-to on re-use", "A how-to on re-use"],
	])("breaks %s between its words, and English only where it breaks itself", (title, broken) => {
		expect(words(title)).toBe(broken);
	});

	it("only ever adds places to break", async () => {
		await fc.assert(
			fc.property(fc.string({ unit: "grapheme" }), (text) => {
				const plain = text.replaceAll("\u200B", "");
				expect(words(`猫${plain}`).replaceAll("\u200B", "")).toBe(`猫${plain}`);
			}),
		);
	});
});

const names = (text: string) => subsetsFor(text).map(({ name }) => name);

describe("the fonts of a card", () => {
	it("is one file for English", () => {
		expect(names("Mark’s Blog, 2026")).toStrictEqual(["Geist"]);
	});

	it("takes only the pieces of the Chinese font that hold a character of the text", () => {
		const subsets = subsetsFor("Mark 的博客");
		expect(new Set(subsets.map(({ name }) => name))).toStrictEqual(
			new Set(["Geist", "Noto Sans SC"]),
		);
		expect(subsets.length).toBeLessThanOrEqual(4);
		for (const char of "的博客") {
			const code = char.codePointAt(0) ?? 0;
			const holding = subsets.filter(({ unicodeRange }) =>
				unicodeRange.some(([first, last]) => code >= first && code <= last),
			);
			expect(holding, char).toHaveLength(1);
		}
	});
});

describe("the address of a card", () => {
	it("is that of the entry in its language, and new after an edit", () => {
		const entry = { slug: "a-post", release: "1a" };
		expect(cardPath("en", "posts", entry)).toBe("/og/posts/a-post.jpg?v=1a");
		expect(cardPath("zh", "docs", entry)).toBe("/zh/og/docs/a-post.jpg?v=1a");
		expect(cardPath("en", "posts", { ...entry, release: "2b" })).not.toBe(
			cardPath("en", "posts", entry),
		);
	});

	it("exists for what has a page of its own", () => {
		expect(["posts", "docs", "pages"].every(hasPages)).toBe(true);
		expect(["notes", "toString", "", undefined].some(hasPages)).toBe(false);
	});
});
