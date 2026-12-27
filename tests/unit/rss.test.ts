/* oxlint-disable vitest/prefer-strict-boolean-matchers -- it contradicts vitest/prefer-to-be-truthy, which flags `.toBe(true)` */
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { GET as answer } from "../../src/pages/rss.xml";
import { postOf, pretendInkstone } from "../support/inkstone";

interface Said {
	title?: string;
	excerpt?: string;
	publishedAt?: string;
}

const home = postOf("home", {
	visibility: "page",
	texts: { en: { html: "<p>Notes &lt;on&gt; things</p>" } },
});

const post = (
	slug: string,
	{ title, excerpt, publishedAt = "2026-12-20T12:00:00Z" }: Said = {},
) => {
	const text = { title: title ?? `Title ${slug}`, excerpt: excerpt ?? `Excerpt ${slug}` };
	return postOf(slug, { publishedAt, texts: { en: text, zh: text } });
};

async function feed(
	posts: ReturnType<typeof postOf>[],
	{
		origin = "https://blog.example",
		currentLocale,
	}: { origin?: string; currentLocale?: string } = {},
) {
	pretendInkstone({ blog: [home, ...posts] });
	const res = await answer({ currentLocale, url: new URL("/rss.xml", origin) } as never);
	return { res, xml: await res.text() };
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date("2027-01-02T03:04:05Z"));
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("rss.xml: response", () => {
	it("serves RSS with a one-hour public cache", async () => {
		const { res } = await feed([post("a")]);
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("application/rss+xml; charset=utf-8");
		expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600");
	});

	it("has the 20 newest, and nothing that is in no list", async () => {
		const many = Array.from({ length: 25 }, (_, i) => post(`p${i}`));
		const { xml } = await feed([postOf("secret", { visibility: "unlisted" }), ...many]);
		expect(xml.match(/<item>/gu)).toHaveLength(20);
		expect(xml).toContain("/posts/p19<");
		expect(xml).not.toContain("secret");
	});

	it("is a feed of its own in Chinese", async () => {
		const { xml } = await feed([post("hello")], { currentLocale: "zh" });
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
	it("has the name of the site, and its sentence escaped", async () => {
		const { xml } = await feed([]);
		expect(xml).toContain("<title>Mark’s Blog</title>");
		expect(xml).toContain("<description>Notes &lt;on&gt; things</description>");
	});

	it("builds absolute links from the address it was asked at", async () => {
		const { xml } = await feed([post("a")], { origin: "https://blog.example" });
		expect(xml).toContain("<link>https://blog.example</link>");
		expect(xml).toContain(
			'<atom:link href="https://blog.example/rss.xml" rel="self" type="application/rss+xml"/>',
		);
		expect(xml).toContain("<link>https://blog.example/posts/a</link>");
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

	it("uses the slug as a permalink guid", async () => {
		const { xml } = await feed([post("hello-world")]);
		expect(xml).toContain('<guid isPermaLink="true">https://blog.example/posts/hello-world</guid>');
	});

	it("formats pubDate as a UTC RFC 822 date", async () => {
		const { xml } = await feed([post("a", { publishedAt: "2026-03-09T08:05:00-05:00" })]);
		expect(xml).toContain("<pubDate>Mon, 09 Mar 2026 13:05:00 GMT</pubDate>");
	});

	it.each([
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
