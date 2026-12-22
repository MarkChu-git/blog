import type { PortableTextBlock } from "emdash";
import { describe, expect, it } from "vite-plus/test";

import { lookOf, prepareThought, saidIn, wordsOf } from "../../src/utils/thought";

const text = (words: string, more: Record<string, unknown> = {}): PortableTextBlock => ({
	_type: "block",
	_key: "b",
	style: "normal",
	children: [{ _type: "span", _key: "s", text: words }],
	...more,
});
const picture = { _type: "image", _key: "i", asset: { _ref: "x" }, alt: "A cat" };
const code = (lines: number) => ({
	_type: "code",
	_key: "c",
	code: Array.from({ length: lines }, () => "x").join("\n"),
});
const item = (words: string) => text(words, { listItem: "bullet", level: 1 });

const spans = (block: PortableTextBlock | undefined) =>
	(block?.children ?? []) as { text: string; marks: string[] }[];
const moments = (block: PortableTextBlock | undefined) =>
	((block?.markDefs ?? []) as { _type: string; s: number }[])
		.filter(({ _type }) => _type === "word")
		.map(({ s }) => s);

describe("lookOf", () => {
	it.each([
		["line", [text("Ship it.")]],
		["line", [text("One."), text("Two.")]],
		["text", [text("word ".repeat(50))]],
		["text", [text("字".repeat(90))]],
		["text", [text("Things:"), item("one")]],
		["quote", [text("Less.", { style: "blockquote" }), text("Somebody")]],
		["picture", [text("Look:"), picture]],
		["code", [text("Look:"), code(2)]],
		["text", [{ _type: "youtube", _key: "y" }]],
	])("is %s", (look, content) => {
		expect(lookOf(content)).toBe(look);
	});
});

describe("wordsOf", () => {
	it("cuts after each word, and keeps its punctuation and space with it", () => {
		expect(wordsOf("“Ship it,” small.", "en")).toStrictEqual(["“Ship ", "it,” ", "small."]);
	});

	it("knows where Chinese words end", () => {
		const words = wordsOf("今天把按钮挪了两个像素，然后找理由。", "zh");
		expect(words).toContain("今天");
		expect(words.some((word) => /^[，。]/u.test(word))).toBe(false);
	});
});

describe("prepareThought", () => {
	it("gives each word its moment, one after the other through all the text", () => {
		const { content, more } = prepareThought([text("Ship it."), text("Then rest.")], "en");
		expect(spans(content[0]).map((span) => span.text)).toStrictEqual(["Ship ", "it."]);
		expect([...moments(content[0]), ...moments(content[1])]).toStrictEqual([0, 0.25, 0.5, 0.75]);
		expect(more).toBe(false);
	});

	it("keeps bold as it is, and links and code in one piece", () => {
		const block = text("", {
			children: [
				{ _type: "span", text: "so very ", marks: ["strong"] },
				{ _type: "span", text: "a long link", marks: ["l"] },
				{ _type: "span", text: "npm run it", marks: ["code"] },
			],
			markDefs: [{ _key: "l", _type: "link", href: "/a" }],
		});
		const [out] = prepareThought([block], "en").content;
		expect(spans(out).map((span) => span.text)).toStrictEqual([
			"so ",
			"very ",
			"a long link",
			"npm run it",
		]);
		expect(spans(out)[1]?.marks).toContain("strong");
		expect(spans(out)[2]?.marks).toContain("l");
	});

	it("cuts a long text into few pieces, and loses nothing", () => {
		const words = "One more word and then another. ".repeat(12);
		const { content } = prepareThought([text(words)], "en");
		expect(spans(content[0]).length).toBeLessThanOrEqual(24);
		expect(saidIn(content)).toBe(words);
	});

	it("takes what fits and says when there is more", () => {
		const long = text("word ".repeat(80));
		expect(prepareThought([long, long], "en")).toMatchObject({ content: [{}], more: true });
		expect(prepareThought([text("Look:"), code(30)], "en").more).toBe(true);
		expect(prepareThought([{ _type: "youtube", _key: "y" }], "en").content).toStrictEqual([]);
	});

	it("counts a list as one block and leaves its items whole", () => {
		const list = ["one", "two", "three", "four"].map((words) => item(words));
		const { content, more } = prepareThought([text("Things:"), ...list], "en");
		expect(content).toHaveLength(5);
		expect(more).toBe(false);
		expect(content[1]).toBe(list[0]);
	});

	it("leaves what it was given as it was", () => {
		const given = [text("Ship it.")];
		const before = structuredClone(given);
		prepareThought(given, "en");
		expect(given).toStrictEqual(before);
	});
});

describe("saidIn", () => {
	it("says a picture by its description", () => {
		expect(saidIn([picture, text("Asleep.")])).toBe("A cat Asleep.");
	});
});
