import { describe, expect, it } from "vite-plus/test";

import { toPortable } from "../../payload/src/site/portable";

const text = (words: string, format = 0) => ({ type: "text", text: words, format });
const paragraph = (...children: object[]) => ({ type: "paragraph", children });
const item = (...children: object[]) => ({ type: "listitem", children });
const list = (listType: string, start: number, ...children: object[]) => ({
	type: "list",
	listType,
	start,
	children,
});
const link = (fields: object) => ({ type: "link", fields, children: [text("there")] });
const read = (...children: object[]) => toPortable({ root: { children } }, "en");
const hrefOf = (fields: object, locale: "en" | "zh" = "en") =>
	toPortable({ root: { children: [paragraph(link(fields))] } }, locale)[0].markDefs?.[0];

describe("toPortable", () => {
	it("gives nothing for a text that was never written, and leaves out empty lines", () => {
		expect(toPortable(null)).toStrictEqual([]);
		expect(toPortable({})).toStrictEqual([]);
		expect(read(paragraph(), paragraph(text("  ")))).toStrictEqual([]);
	});

	it("keeps every mark of a text", () => {
		expect(read(paragraph(text("a", 1 + 2 + 16)))[0].children?.[0].marks).toStrictEqual([
			"strong",
			"em",
			"code",
		]);
	});

	it("says where a numbered list begins, so that two lists are not one", () => {
		const blocks = read(
			list("bullet", 1, item(text("a"))),
			list("number", 3, item(text("b")), item(text("c"))),
		);
		expect(blocks.map(({ listItem, start }) => [listItem, start])).toStrictEqual([
			["bullet", undefined],
			["number", 3],
			["number", undefined],
		]);
	});

	it("puts a list inside a list one level deeper", () => {
		const blocks = read(
			list("bullet", 1, item(text("a")), item(list("number", 1, item(text("b"))))),
		);
		expect(blocks.map(({ listItem, level }) => [listItem, level])).toStrictEqual([
			["bullet", 1],
			["number", 2],
		]);
	});

	it("leads to an entry in the language of the page", () => {
		const doc = { relationTo: "posts", value: { slug: "a-post" } };
		expect(hrefOf({ linkType: "internal", doc })).toMatchObject({ href: "/posts/a-post" });
		expect(hrefOf({ linkType: "internal", doc }, "zh")).toMatchObject({
			href: "/zh/posts/a-post",
		});
	});

	it("leads nowhere when the entry is gone or not published", () => {
		expect(hrefOf({ linkType: "internal", doc: { relationTo: "posts", value: 7 } })).toMatchObject({
			href: "",
		});
	});

	it("completes an address without its protocol, and keeps the wish for a new tab", () => {
		expect(hrefOf({ url: "www.example.com", newTab: true })).toMatchObject({
			href: "https://www.example.com",
			blank: true,
		});
		expect(hrefOf({ url: "https://example.com" })).toMatchObject({ blank: false });
	});
});
