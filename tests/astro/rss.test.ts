import { DOMParser } from "linkedom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { GET as getFeed } from "../../src/pages/rss.xml";

interface Post {
	id: string;
	data: { id?: string; slug?: string; title?: string; excerpt?: string; publishedAt: Date | null };
}

const collection = vi.hoisted(() => ({ entries: [] as Post[], options: [] as unknown[] }));
const settings = vi.hoisted(() => ({ value: undefined as Record<string, unknown> | undefined }));

vi.mock(
	import("emdash"),
	() =>
		({
			getSiteSettings: () => Promise.resolve(settings.value),
			getEmDashEntry: () => Promise.resolve({ entry: null }),
			extractPlainText: () => "",
			getEmDashCollection: (name: string, options: unknown) => {
				collection.options.push([name, options]);
				return Promise.resolve({ entries: collection.entries });
			},
		}) as never,
);

const NOW = new Date("2026-03-01T12:00:00Z");

const post = (id: string, overrides: Partial<Post["data"]> = {}): Post => ({
	id,
	data: {
		id: `ulid-${id}`,
		slug: id,
		title: `Title of ${id}`,
		excerpt: `Excerpt of ${id}`,
		publishedAt: new Date("2026-01-15T08:30:00Z"),
		...overrides,
	},
});

async function feed(
	options: { site?: string; origin?: string } = {},
): Promise<{ response: Response; xml: string }> {
	const url = new URL("/rss.xml", options.origin ?? "http://localhost:4321");
	const site = options.site === undefined ? undefined : new URL(options.site);
	const response = await getFeed({ site, url } as Parameters<typeof getFeed>[0]);
	return { response, xml: await response.text() };
}

function parse(xml: string) {
	const document = new DOMParser().parseFromString(xml, "text/xml") as unknown as Document;
	const text = (selector: string) => document.querySelector(selector)?.textContent;
	return { document, text, items: [...document.querySelectorAll("item")] };
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	collection.entries = [];
	collection.options = [];
	settings.value = { title: "Field Notes", tagline: "Writing about small tools" };
});

afterEach(() => {
	vi.useRealTimers();
});

describe("rss.xml response", () => {
	it("is served as RSS XML in UTF-8", async () => {
		const { response } = await feed();
		expect(response.headers.get("Content-Type")).toBe("application/rss+xml; charset=utf-8");
	});

	it("lets shared caches keep the feed for an hour", async () => {
		const { response } = await feed();
		expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
	});

	it("returns 200", async () => {
		const { response } = await feed();
		expect(response.status).toBe(200);
	});

	it("starts with an XML declaration", async () => {
		const { xml } = await feed();
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	});

	it("declares RSS 2.0 with the Atom namespace", async () => {
		const { xml } = await feed();
		expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
	});

	it("asks for the 20 newest posts by publish date", async () => {
		await feed();
		expect(collection.options).toStrictEqual([
			["posts", { locale: "en", orderBy: { published_at: "desc" }, limit: 20 }],
		]);
	});
});

describe("rss.xml channel", () => {
	it("takes title and description from the site settings", async () => {
		const { xml } = await feed();
		const { text } = parse(xml);
		expect(text("channel > title")).toBe("Field Notes");
		expect(text("channel > description")).toBe("Writing about small tools");
	});

	it("falls back to the default identity without settings", async () => {
		settings.value = undefined;
		const { xml } = await feed();
		const { text } = parse(xml);
		expect(text("channel > title")).toBe("Mark’s Blog");
		expect(text("channel > description")).toBe("Thoughts, stories, and ideas.");
	});

	it("uses the request origin when no site is configured", async () => {
		const { xml } = await feed({ origin: "http://localhost:4321" });
		expect(xml).toContain("<link>http://localhost:4321</link>");
		expect(xml).toContain('<atom:link href="http://localhost:4321/rss.xml"');
	});

	it("prefers the configured site and drops its trailing slash", async () => {
		const { xml } = await feed({ site: "https://example.com/", origin: "http://localhost:4321" });
		expect(xml).toContain("<link>https://example.com</link>");
		expect(xml).toContain('<atom:link href="https://example.com/rss.xml" rel="self"');
		expect(xml).not.toContain("localhost");
	});

	it("advertises itself with an atom self link", async () => {
		const { xml } = await feed();
		expect(xml).toContain('rel="self" type="application/rss+xml"/>');
	});

	it("stamps lastBuildDate in RFC 822 form", async () => {
		const { xml } = await feed();
		expect(xml).toContain("<lastBuildDate>Sun, 01 Mar 2026 12:00:00 GMT</lastBuildDate>");
	});

	it("declares the language", async () => {
		const { xml } = await feed();
		expect(xml).toContain("<language>en-us</language>");
	});

	it("escapes markup in the site title and tagline", async () => {
		settings.value = { title: `Tom & "Jerry" <Co>`, tagline: "It's <b>big</b>" };
		const { xml } = await feed();
		const { text } = parse(xml);
		expect(text("channel > title")).toBe(`Tom & "Jerry" <Co>`);
		expect(text("channel > description")).toBe("It's <b>big</b>");
		expect(xml).not.toContain("<b>big</b>");
	});
});

describe("rss.xml items", () => {
	it("renders one item per published post, in the order given", async () => {
		collection.entries = [post("newest"), post("middle"), post("oldest")];
		const { xml } = await feed({ site: "https://example.com" });
		const { items } = parse(xml);
		const links = items.map((item) => item.querySelector("link")?.textContent);
		expect(links).toStrictEqual([
			"https://example.com/posts/newest",
			"https://example.com/posts/middle",
			"https://example.com/posts/oldest",
		]);
	});

	it("never produces a double slash in post links, whatever form the site takes", async () => {
		collection.entries = [post("a")];
		for (const site of [
			"https://example.com",
			"https://example.com/",
			"https://example.com/blog/",
		]) {
			const { xml } = await feed({ site });
			expect(xml).not.toMatch(/[^:]\/\/posts/u);
		}
	});

	it("marks the permalink as the guid", async () => {
		collection.entries = [post("hello")];
		const { xml } = await feed({ site: "https://example.com" });
		expect(xml).toContain('<guid isPermaLink="true">https://example.com/posts/hello</guid>');
	});

	it("formats pubDate as an RFC 822 UTC timestamp", async () => {
		collection.entries = [post("a", { publishedAt: new Date("2026-01-15T08:30:00Z") })];
		const { xml } = await feed();
		expect(xml).toContain("<pubDate>Thu, 15 Jan 2026 08:30:00 GMT</pubDate>");
	});

	it("skips posts that have no publish date", async () => {
		collection.entries = [post("live"), post("draft", { publishedAt: null }), post("live2")];
		const { xml } = await feed();
		const { items } = parse(xml);
		expect(items).toHaveLength(2);
		expect(xml).not.toContain("draft");
	});

	it("labels untitled posts", async () => {
		collection.entries = [post("x", { title: undefined })];
		const { xml } = await feed();
		expect(parse(xml).text("item > title")).toBe("Untitled");
	});

	it("emits an empty description when there is no excerpt", async () => {
		collection.entries = [post("x", { excerpt: undefined })];
		const { xml } = await feed();
		expect(xml).toContain("<description></description>");
	});

	it("escapes the five XML special characters in title and excerpt", async () => {
		collection.entries = [
			post("x", { title: `A & B < C > D "q" 'a'`, excerpt: `<script>alert("x")</script> & more` }),
		];
		const { xml } = await feed();
		expect(xml).toContain("<title>A &amp; B &lt; C &gt; D &quot;q&quot; &apos;a&apos;</title>");
		expect(xml).not.toContain("<script>");
		const { items } = parse(xml);
		expect(items[0]?.querySelector("description")?.textContent).toBe(
			`<script>alert("x")</script> & more`,
		);
	});

	it("escapes ampersands exactly once", async () => {
		collection.entries = [post("x", { title: "Q&A &amp; more" })];
		const { xml } = await feed();
		expect(xml).toContain("<title>Q&amp;A &amp;amp; more</title>");
	});

	it("keeps unicode titles intact", async () => {
		collection.entries = [post("x", { title: "日本語のタイトル 🚀" })];
		const { xml } = await feed();
		expect(parse(xml).text("item > title")).toBe("日本語のタイトル 🚀");
	});

	it("renders a valid, empty channel when there are no posts", async () => {
		const { xml } = await feed();
		const { items, text } = parse(xml);
		expect(items).toHaveLength(0);
		expect(text("channel > title")).toBe("Field Notes");
	});
});

describe("rss.xml well-formedness", () => {
	it("parses as XML for a feed full of hostile content", async () => {
		collection.entries = Array.from({ length: 20 }, (_, i) =>
			post(`p${i}`, { title: `<${i}> & "${i}"`, excerpt: `]]> <![CDATA[ ${i} ]]>` }),
		);
		const { xml } = await feed({ site: "https://example.com" });
		const { items } = parse(xml);
		expect(items).toHaveLength(20);
		expect(
			items.every(
				(item) => item.querySelectorAll("title, link, guid, pubDate, description").length === 5,
			),
		).toBe(true);
	});

	it("matches the markup snapshot", async () => {
		collection.entries = [
			post("first-post", { title: "First & foremost", excerpt: "The <start>." }),
			post("second-post", { publishedAt: new Date("2025-12-31T23:59:59Z") }),
		];
		const { xml } = await feed({ site: "https://example.com/" });
		expect(xml).toMatchSnapshot();
	});
});
