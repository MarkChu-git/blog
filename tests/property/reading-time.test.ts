import type { PortableTextBlock } from "emdash";
import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { getReadingTime } from "../../src/utils/reading-time";

const block = (text: string): PortableTextBlock => ({
	_type: "block",
	_key: "k",
	children: [{ _type: "span", text }],
});

const word = fc.stringMatching(/^[a-z]{1,8}$/u);
const words = fc.array(word, { maxLength: 1200 });
const doc = (ws: string[]) => [block(ws.join(" "))];
const malformedContent = fc.oneof(
	fc.constant(void 0),
	fc.constant(null),
	fc.integer(),
	fc.string(),
	fc.array(fc.object()),
);
const han = fc.stringMatching(/^[\u4E00-\u9FFF]{1,2000}$/u);

describe("getReadingTime", () => {
	it("is a positive integer for any input, including empty and malformed", async () => {
		await fc.assert(
			fc.property(malformedContent, (anything) => {
				const minutes = getReadingTime(anything as unknown as PortableTextBlock[]);
				expect(Number.isInteger(minutes)).toBe(true);
				expect(minutes).toBeGreaterThanOrEqual(1);
			}),
		);
	});

	it("survives text blocks whose spans are malformed", async () => {
		const span = fc.record({ _type: fc.string(), text: fc.anything() });
		await fc.assert(
			fc.property(fc.array(span, { maxLength: 6 }), (children) => {
				const blocks = [{ _type: "block", _key: "k", children }] as unknown as PortableTextBlock[];
				expect(getReadingTime(blocks)).toBeGreaterThanOrEqual(1);
			}),
		);
	});

	it("is exactly ceil(words / 200), at least 1, for plain prose", async () => {
		await fc.assert(
			fc.property(words, (ws) => {
				expect(getReadingTime(doc(ws))).toBe(Math.max(1, Math.ceil(ws.length / 200)));
			}),
		);
	});

	it("is monotonic: adding words never shortens the estimate", async () => {
		await fc.assert(
			fc.property(words, words, (a, extra) => {
				expect(getReadingTime(doc([...a, ...extra]))).toBeGreaterThanOrEqual(
					getReadingTime(doc(a)),
				);
			}),
		);
	});

	it("does not depend on how the words are split into blocks", async () => {
		await fc.assert(
			fc.property(words, fc.nat({ max: 1200 }), (ws, cut) => {
				const at = Math.min(cut, ws.length);
				const split = [block(ws.slice(0, at).join(" ")), block(ws.slice(at).join(" "))];
				expect(getReadingTime(split)).toBe(getReadingTime(doc(ws)));
			}),
		);
	});

	it("counts CJK text at 500 characters per minute", async () => {
		await fc.assert(
			fc.property(han, (text) => {
				expect(getReadingTime([block(text)])).toBe(Math.max(1, Math.ceil(text.length / 500)));
			}),
		);
	});
});
