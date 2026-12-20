/* oxlint-disable vitest/prefer-strict-boolean-matchers -- it contradicts vitest/prefer-to-be-truthy, which flags `.toBe(true)` */
import type { PortableTextBlock } from "emdash";
import { describe, expect, it } from "vite-plus/test";

import { getReadingTime } from "../../src/utils/reading-time";

/** One normal block whose spans carry the given texts. */
const para = (...texts: string[]): PortableTextBlock => ({
	_type: "block",
	_key: "k",
	style: "normal",
	children: texts.map((text, i) => ({ _type: "span", _key: `s${i}`, text })),
});

/** Reading time of a single paragraph made of the given span texts. */
const minutes = (...texts: string[]) => getReadingTime([para(...texts)]);

/** `n` distinct single-letter-ish words separated by one space. */
const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
/** `n` Han characters. */
const han = (n: number) => "字".repeat(n);

describe("getReadingTime: empty and malformed input", () => {
	it("never drops below one minute for empty or non-array input", () => {
		const inputs: Record<string, unknown> = {
			undefined,
			"an empty array": [],
			null: null,
			"a string": "hello world",
			"an object": {},
		};
		for (const [label, input] of Object.entries(inputs)) {
			expect(getReadingTime(input as PortableTextBlock[] | undefined), `[${label}]`).toBe(1);
		}
	});

	it("ignores blocks that carry no readable text", () => {
		const blocks: Record<string, unknown> = {
			"an image block": { _type: "image", _key: "i" },
			"a code block": { _type: "code", _key: "c", code: words(1000) },
			"a block without children": { _type: "block", _key: "b" },
			"a block with non-array children": { _type: "block", _key: "b", children: "x" },
			"a callout (custom type)": { _type: "callout", _key: "c", body: words(1000) },
		};
		for (const [label, block] of Object.entries(blocks)) {
			expect(getReadingTime([block as PortableTextBlock]), `[${label}]`).toBe(1);
		}
	});

	it("ignores children that are not spans or have no string text", () => {
		const block: PortableTextBlock = {
			_type: "block",
			_key: "b",
			children: [
				{ _type: "inlineImage", text: words(900) },
				{ _type: "span", text: 42 },
				{ _type: "span" },
				{ _type: "span", text: null },
			],
		};
		expect(getReadingTime([block])).toBe(1);
	});

	it("counts only the text blocks of a mixed document", () => {
		const doc = [
			para(words(200)),
			{ _type: "image", _key: "i" } as PortableTextBlock,
			{ _type: "code", _key: "c", code: words(5000) } as PortableTextBlock,
			para(words(1)),
		];
		// 201 words in total.
		expect(getReadingTime(doc)).toBe(2);
	});
});

describe("getReadingTime: Latin text at 200 words per minute", () => {
	it("rounds up at 200 words per minute", () => {
		const table: [number, number][] = [
			[0, 1],
			[1, 1],
			[199, 1],
			[200, 1],
			[201, 2],
			[399, 2],
			[400, 2],
			[401, 3],
			[1000, 5],
			[1001, 6],
			[20_000, 100],
		];
		for (const [count, expected] of table) {
			expect(minutes(words(count)), `[${count} words]`).toBe(expected);
		}
	});

	it("joins the spans of one block without a separator", () => {
		// "foo" + "bar" is one word, not two.
		expect(minutes(words(199), "foo", "bar")).toBe(1);
		expect(minutes(words(199), " foo", " bar")).toBe(2);
	});

	it("separates blocks with a space so the last and first words do not fuse", () => {
		const blocks = [para(words(100)), para(words(100)), para("x")];
		expect(getReadingTime(blocks)).toBe(2);
	});

	it("treats any run of whitespace as a single separator", () => {
		const spaced = Array.from({ length: 201 }, (_, i) => `w${i}`).join(" \t\n  \r\n ");
		expect(minutes(spaced)).toBe(2);
	});

	it("treats non-breaking and ideographic spaces as word separators", () => {
		const nbsp = Array.from({ length: 201 }, (_, i) => `w${i}`).join("\u00A0");
		const ideographic = Array.from({ length: 201 }, (_, i) => `w${i}`).join("\u3000");
		expect(minutes(nbsp)).toBe(2);
		expect(minutes(ideographic)).toBe(2);
	});

	it("does not count leading, trailing or whitespace-only text as words", () => {
		expect(minutes(`   ${words(200)}   `)).toBe(1);
		expect(minutes("   \n\t  ")).toBe(1);
	});

	it("counts an emoji or accented token as one word", () => {
		expect(minutes(`${words(199)} 🎉`)).toBe(1);
		expect(minutes(`${words(199)} 🎉 café`)).toBe(2);
	});

	it("counts hyphenated and punctuated tokens as single words", () => {
		const text = `${words(197)} well-known e.g. state-of-the-art`;
		expect(minutes(text)).toBe(1);
	});
});

describe("getReadingTime: CJK text at 500 characters per minute", () => {
	it("counts Han, Hiragana, Katakana and Hangul characters individually", () => {
		for (const ch of ["字", "あ", "ア", "한"]) {
			expect(minutes(ch.repeat(500)), `${ch}x500`).toBe(1);
			expect(minutes(ch.repeat(501)), `${ch}x501`).toBe(2);
			expect(minutes(ch.repeat(1000)), `${ch}x1000`).toBe(2);
			expect(minutes(ch.repeat(1001)), `${ch}x1001`).toBe(3);
		}
	});

	it("does not treat unspaced CJK as a single word", () => {
		// One "word" by whitespace splitting, but 2500 characters of reading.
		expect(minutes(han(2500))).toBe(5);
	});

	it("separates CJK from adjacent Latin letters", () => {
		// "hello世界" is one Latin word plus two CJK characters.
		expect(minutes(`${words(199)}hello${han(2)}`)).toBe(1);
		expect(minutes(`${words(199)} hello${han(2)}`)).toBe(2);
	});

	it("adds Latin and CJK minutes before rounding up", () => {
		// 100 words (0.5 min) + 250 characters (0.5 min) is exactly one minute.
		expect(minutes(`${words(100)} ${han(250)}`)).toBe(1);
		// 100 words (0.5) + 300 characters (0.6) tips over into a second minute.
		expect(minutes(`${words(100)} ${han(300)}`)).toBe(2);
		// 200 words (1.0) + 500 characters (1.0).
		expect(minutes(`${words(200)} ${han(500)}`)).toBe(2);
	});

	it("does not count full-width punctuation as CJK reading characters", () => {
		// "。" is in the Common script, so a run of them is one Latin-style word, not 1000 characters.
		expect(minutes("。".repeat(1000))).toBe(1);
	});

	it("handles CJK split across spans and blocks", () => {
		const doc = [para(han(250), han(250)), para(han(1))];
		expect(getReadingTime(doc)).toBe(2);
	});
});

describe("getReadingTime: invariants", () => {
	it("is deterministic", () => {
		const doc = [para(words(333), han(77))];
		expect(getReadingTime(doc)).toBe(getReadingTime(doc));
	});

	it("never decreases as text is appended", () => {
		let previous = 0;
		for (let n = 0; n <= 1500; n += 37) {
			const current = minutes(words(n));
			expect(current).toBeGreaterThanOrEqual(previous);
			previous = current;
		}
	});

	it("always returns a positive integer", () => {
		for (const n of [0, 1, 7, 150, 777, 4321]) {
			const current = minutes(`${words(n)} ${han(n)}`);
			expect(Number.isInteger(current)).toBeTruthy();
			expect(current).toBeGreaterThan(0);
		}
	});

	it("does not mutate its input", () => {
		const doc = [para("a b c")];
		const before = JSON.stringify(doc);
		getReadingTime(doc);
		expect(JSON.stringify(doc)).toBe(before);
	});
});
