/* oxlint-disable vitest/prefer-strict-boolean-matchers -- it contradicts vitest/prefer-to-be-truthy, which flags `.toBe(true)` */
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
	getEmDashCollection: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
	getSiteSettings: vi.fn<() => Promise<unknown>>(),
	getEmDashEntry: () => Promise.resolve({ entry: null }),
	extractPlainText: () => "",
}));

vi.mock(import("emdash"), () => mocks as never);

import { GET } from "../../src/pages/rss.xml";

const getFeed = GET;

interface FakePost {
	id: string;
	data: {
		id?: string;
		slug?: string;
		title?: string | null;
		excerpt?: string | null;
		publishedAt?: Date | null;
	};
}

const post = (id: string, data: FakePost["data"] = {}): FakePost => ({
	id,
	data: {
		id: `ulid-${id}`,
		slug: id,
		title: `Title ${id}`,
		excerpt: `Excerpt ${id}`,
		publishedAt: new Date("2026-12-20T12:00:00Z"),
		...data,
	},
});

async function feed(
	posts: FakePost[],
	{
		site,
		origin = "https://blog.example",
		currentLocale,
	}: { site?: URL; origin?: string; currentLocale?: string } = {},
) {
	mocks.getEmDashCollection.mockResolvedValue({ entries: posts });
	const res = await getFeed({ site, currentLocale, url: new URL("/rss.xml", origin) } as never);
	return { res, xml: await res.text() };
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date("2027-01-02T03:04:05Z"));
	mocks.getSiteSettings.mockResolvedValue({ title: "Ink & Paper", tagline: "Notes <on> things" });
});

afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe("rss.xml: response", () => {
	it("serves RSS with a one-hour public cache", async () => {
		const { res } = await feed([post("a")]);
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("application/rss+xml; charset=utf-8");
		expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
	});

	it("asks for the 20 newest posts by publish date", async () => {
		await feed([]);
		expect(mocks.getEmDashCollection).toHaveBeenCalledWith("posts", {
			locale: "en",
			orderBy: { published_at: "desc" },
			limit: 20,
		});
	});

	it("is a feed of its own in Chinese", async () => {
		const { xml } = await feed([post("hello")], { currentLocale: "zh" });
		expect(mocks.getEmDashCollection).toHaveBeenCalledWith(
			"posts",
			expect.objectContaining({ locale: "zh" }),
		);
		expect(xml).toContain("<language>zh-cn</language>");
		expect(xml).toContain("<link>https://blog.example/zh</link>");
		expect(xml).toContain('href="https://blog.example/zh/rss.xml"');
		expect(xml).toContain("<link>https://blog.example/zh/posts/hello</link>");
	});

	it("starts with an XML declaration and declares the atom namespace", async () => {
		const { xml } = await feed([post("a")]);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBeTruthy();
		expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
		expect(xml.trimEnd().endsWith("</rss>")).toBeTruthy();
	});

	it("stamps lastBuildDate with the current time in RFC 822 form", async () => {
		const { xml } = await feed([post("a")]);
		expect(xml).toContain("<lastBuildDate>Sat, 02 Jan 2027 03:04:05 GMT</lastBuildDate>");
	});
});

describe("rss.xml: channel", () => {
	it("escapes the site title and tagline", async () => {
		const { xml } = await feed([]);
		expect(xml).toContain("<title>Ink &amp; Paper</title>");
		expect(xml).toContain("<description>Notes &lt;on&gt; things</description>");
	});

	it("falls back to the default identity when settings are empty", async () => {
		mocks.getSiteSettings.mockResolvedValue({});
		const { xml } = await feed([]);
		expect(xml).toContain("<title>Mark’s Blog</title>");
		expect(xml).toContain("<description>Thoughts, stories, and ideas.</description>");
	});

	it("builds absolute links from the request origin when no site is configured", async () => {
		const { xml } = await feed([post("a")], { origin: "https://blog.example" });
		expect(xml).toContain("<link>https://blog.example</link>");
		expect(xml).toContain(
			'<atom:link href="https://blog.example/rss.xml" rel="self" type="application/rss+xml"/>',
		);
		expect(xml).toContain("<link>https://blog.example/posts/a</link>");
	});

	it("prefers the configured site over the request origin", async () => {
		const { xml } = await feed([post("a")], {
			site: new URL("https://canonical.example"),
			origin: "http://localhost:4321",
		});
		expect(xml).toContain("https://canonical.example");
		expect(xml).not.toContain("localhost");
	});

	it("never produces a double slash when the configured site ends with one", async () => {
		const { xml } = await feed([post("a")], { site: new URL("https://canonical.example/") });
		expect(xml).toContain("<link>https://canonical.example/posts/a</link>");
		expect(xml).toContain('href="https://canonical.example/rss.xml"');
		expect(xml).not.toMatch(/example\/\/[a-z]/u);
	});
});

describe("rss.xml: items", () => {
	it("renders one item per published post, in order", async () => {
		const { xml } = await feed([post("one"), post("two"), post("three")]);
		expect(xml.match(/<item>/gu)).toHaveLength(3);
		expect(xml.indexOf("/posts/one")).toBeLessThan(xml.indexOf("/posts/two"));
		expect(xml.indexOf("/posts/two")).toBeLessThan(xml.indexOf("/posts/three"));
	});

	it("emits an empty channel for no posts", async () => {
		const { xml } = await feed([]);
		expect(xml).not.toContain("<item>");
		expect(xml).toContain("</channel>");
	});

	it("skips drafts that have no publish date", async () => {
		const { xml } = await feed([
			post("live"),
			post("draft-null", { publishedAt: null }),
			post("draft-missing", { publishedAt: undefined }),
		]);
		expect(xml.match(/<item>/gu)).toHaveLength(1);
		expect(xml).not.toContain("draft");
	});

	it("uses the slug as a permalink guid", async () => {
		const { xml } = await feed([post("hello-world")]);
		expect(xml).toContain('<guid isPermaLink="true">https://blog.example/posts/hello-world</guid>');
	});

	it("formats pubDate as a UTC RFC 822 date", async () => {
		const { xml } = await feed([post("a", { publishedAt: new Date("2026-03-09T08:05:00-05:00") })]);
		expect(xml).toContain("<pubDate>Mon, 09 Mar 2026 13:05:00 GMT</pubDate>");
	});

	it.each([
		["", "Untitled"],
		[null, "Untitled"],
		[undefined, "Untitled"],
		["Plain", "Plain"],
		["Tom & Jerry", "Tom &amp; Jerry"],
		["<b>bold</b>", "&lt;b&gt;bold&lt;/b&gt;"],
		['say "hi"', "say &quot;hi&quot;"],
		["it's", "it&apos;s"],
		["already &amp; escaped", "already &amp;amp; escaped"],
		["日本語 🎉", "日本語 🎉"],
		["]]> not a cdata end", "]]&gt; not a cdata end"],
	])("renders the title %j as %j", async (title, expected) => {
		const { xml } = await feed([post("a", { title })]);
		expect(xml).toContain(`<title>${expected}</title>`);
	});

	it.each([
		[null, "<description></description>"],
		[undefined, "<description></description>"],
		["", "<description></description>"],
		["a < b && c > d", "<description>a &lt; b &amp;&amp; c &gt; d</description>"],
	])("renders the excerpt %j as %j", async (excerpt, expected) => {
		const { xml } = await feed([post("a", { excerpt })]);
		expect(xml).toContain(`    ${expected}`);
	});

	it("never leaks raw angle brackets from user text into the markup", async () => {
		const { xml } = await feed([
			post("a", { title: "<script>alert(1)</script>", excerpt: "<img src=x onerror=1>" }),
		]);
		expect(xml).not.toContain("<script>");
		expect(xml).not.toContain("<img");
	});
});
