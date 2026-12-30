import { describe, expect, it, vi } from "vite-plus/test";

import { postRows } from "../../src/features/posts/rows";
import { seriesCards } from "../../src/features/series/cards";
import { entriesIn } from "../../src/inkstone/entries";
import { groupsIn } from "../../src/inkstone/terms";
import { postOf } from "../support/inkstone";

interface Asked {
	src: string;
	width: number;
	height: number;
}

vi.mock(import("astro:assets"), () => ({
	// Says in the address what was asked for.
	getImage: (asked: object) => {
		const { src, width, height } = asked as Asked;
		return Promise.resolve({
			src: `${src}?${width}x${height}`,
			srcSet: { attribute: "sizes" },
		}) as Promise<never>;
	},
}));

const PHOTO = { shareImage: "https://ink.test/a.jpg", shareImageAlt: "A desk" };

describe("a row in a list of posts", () => {
	it("has the title, the words and the picture it holds back, in the order it was given", async () => {
		const posts = [
			postOf("a desk", {
				...PHOTO,
				publishedAt: "2026-05-01T09:00:00Z",
				texts: { en: { title: "A desk", excerpt: "Of wood.", words: 401 }, zh: { words: 501 } },
			}),
			postOf("plain", { publishedAt: "2026-04-01T09:00:00Z", texts: { en: "Plain" } }),
		];
		await expect(postRows("en", entriesIn(posts, "en"))).resolves.toStrictEqual([
			{
				href: "/posts/a%20desk",
				title: "A desk",
				summary: "Of wood.",
				date: new Date("2026-05-01T09:00:00Z"),
				image: {
					src: "https://ink.test/a.jpg?1200x800",
					alt: "A desk",
					srcSet: "sizes",
					width: 1200,
					height: 800,
				},
				readingTime: 3,
			},
			{
				href: "/posts/plain",
				title: "Plain",
				summary: "",
				date: new Date("2026-04-01T09:00:00Z"),
				image: undefined,
				readingTime: 1,
			},
		]);
		await expect(postRows("zh", entriesIn(posts, "zh"))).resolves.toMatchObject([
			{ href: "/zh/posts/a%20desk", readingTime: 2 },
		]);
	});
});

describe("the card of a series", () => {
	it("is a wide picture over the parts, which do not repeat its name", async () => {
		const posts = [
			postOf("knives", {
				publishedAt: "2026-05-02T09:00:00Z",
				fields: { series: "Tools" },
				texts: { zh: "Tools, Part 2: Knives" },
			}),
			postOf("why", {
				publishedAt: "2026-05-01T09:00:00Z",
				fields: { series: "Tools" },
				texts: { zh: "Why tools" },
			}),
			postOf("tools", {
				...PHOTO,
				visibility: "page",
				texts: { zh: { title: "Tools", excerpt: "On tools." } },
			}),
		];
		await expect(seriesCards("zh", groupsIn(posts, "series", "zh"))).resolves.toStrictEqual([
			{
				title: "Tools",
				href: "/zh/series/tools",
				description: "On tools.",
				image: {
					src: "https://ink.test/a.jpg?1200x600",
					alt: "A desk",
					srcSet: "sizes",
					width: 1200,
					height: 600,
				},
				parts: [
					{ title: "Why tools", href: "/zh/posts/why" },
					{ title: "Knives", href: "/zh/posts/knives" },
				],
			},
		]);
	});
});
