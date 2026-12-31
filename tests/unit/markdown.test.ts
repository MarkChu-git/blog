import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { markdownFor } from "../../src/inkstone/markdown";
import { GET as list } from "../../src/pages/llms.txt";
import { postOf, pretendInkstone } from "../support/inkstone";

afterEach(() => {
	vi.unstubAllGlobals();
});

const ask = (collection: Parameters<typeof markdownFor>[0], slug: string, currentLocale = "en") =>
	markdownFor(collection)({
		params: { slug },
		currentLocale,
		redirect: (to: string, status: number) =>
			new Response(null, { status, headers: { Location: to } }),
	} as never);

describe("an entry as Markdown, for agents", () => {
	it("is Inkstone's own, in the language of the address, from the space it is in", async () => {
		const asked = pretendInkstone({
			docs: [postOf("a", { texts: { en: { clean: "A" }, "zh-Hans": { clean: "甲的正文" } } })],
		});
		const answer = await ask("docs", "a", "zh");
		expect(answer.status).toBe(200);
		expect(asked.map(({ space }) => space)).toStrictEqual(["docs", "docs"]);
		await expect(answer.text()).resolves.toContain("甲的正文");
	});

	it("is at another address when the slug has changed or a translation is missing", async () => {
		pretendInkstone({ blog: [postOf("new", { former: ["old"] })] });
		const old = await ask("posts", "old");
		expect([old.status, old.headers.get("Location")]).toStrictEqual([301, "/posts/new.md"]);
		const chinese = await ask("posts", "new", "zh");
		expect([chinese.status, chinese.headers.get("Location")]).toStrictEqual([302, "/posts/new.md"]);
	});

	it("is nothing where there is no such entry", async () => {
		const asked = pretendInkstone({ blog: [postOf("a")] });
		const answers = [await ask("posts", "b"), await ask("pages", "a")];
		expect(answers.map(({ status }) => status)).toStrictEqual([404, 404]);
		expect(asked).toHaveLength(2);
	});
});

const text = (title: string) => ({ title, excerpt: `About ${title}`, clean: title });

describe("llms.txt", () => {
	it("lists what agents may have as Markdown, in both languages, and nothing else", async () => {
		const asked = pretendInkstone({
			blog: [
				postOf("a", { texts: { en: text("A"), zh: text("甲") } }),
				postOf("closed"),
				postOf("hidden", { noindex: true, texts: { en: text("Hidden") } }),
				postOf("unlisted", { visibility: "unlisted", texts: { en: text("Unlisted") } }),
				postOf("about", { visibility: "page", texts: { en: text("Me") } }),
				postOf("home", { visibility: "page", texts: { en: text("Home") } }),
			],
			docs: [postOf("d", { texts: { zh: text("文档") } })],
		});
		const answer = await list({ url: new URL("https://site.test/llms.txt") } as never);
		expect(answer.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
		expect(asked.every(({ query }) => query.has("clean"))).toBe(true);
		const said = await answer.text();
		expect(said).toMatch(/^# Mark’s Blog\n/u);
		expect(said).toContain("About A");
		expect([...said.matchAll(/\((https:[^)]+)\)/gu)].map(([, url]) => url)).toStrictEqual([
			"https://site.test/posts/a.md",
			"https://site.test/pages/about.md",
			"https://site.test/zh/posts/a.md",
			"https://site.test/zh/docs/d.md",
		]);
	});
});
