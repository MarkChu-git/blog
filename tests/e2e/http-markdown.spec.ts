import { expect, test } from "@playwright/test";

import { PATH } from "../support/picks";
import { headersOf, pageBody } from "./http-util";

// What agents read instead of the pages: `/posts/[slug].md`, `/docs/[slug].md`, `/pages/[slug].md`
// and the list of them, `/llms.txt`.

test.describe("Markdown for agents", () => {
	for (const path of [PATH.post, PATH.doc, PATH.page, `/zh${PATH.post}`]) {
		test(`${path}.md is the text, and its page says so`, async ({ request, baseURL }) => {
			const res = await request.get(`${path}.md`);
			expect(res.status()).toBe(200);
			expect(headersOf(res)["content-type"]).toContain("text/markdown");
			const text = await res.text();
			expect(text).not.toMatch(/<(?:p|div|figure)\b/u);
			expect(text.length).toBeGreaterThan(100);
			const page = await pageBody(request, path);
			const { origin } = new URL(baseURL ?? "");
			expect(page).toContain(
				`<link rel="alternate" type="text/markdown" href="${origin}${path}.md">`,
			);
		});
	}

	test("a text that is not there is a 404, and so is a draft", async ({ request }) => {
		for (const path of ["/posts/no-such-post", PATH.draft, "/docs/no-such-doc"]) {
			const res = await request.get(`${path}.md`);
			expect.soft(res.status(), path).toBe(404);
		}
	});

	test("/llms.txt leads to every one of them, and each is there", async ({ request }) => {
		const res = await request.get("/llms.txt");
		expect(res.status()).toBe(200);
		const list = await res.text();
		const paths = [...list.matchAll(/\]\((https?:[^)]+)\)/gu)].map(
			([, url]) => new URL(url).pathname,
		);
		expect(paths).toContain(`${PATH.post}.md`);
		expect(paths).toContain(`/zh${PATH.doc}.md`);
		expect(paths).not.toContain(`${PATH.blocks}.md`);
		const answers = await Promise.all(paths.map((path) => request.get(path)));
		expect(answers.filter((answer) => !answer.ok()).map((answer) => answer.url())).toStrictEqual(
			[],
		);
	});
});
