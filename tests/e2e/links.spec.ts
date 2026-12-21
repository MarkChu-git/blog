import { expect, test } from "@playwright/test";

// Crawl internal links from the main entry pages and require each to resolve.
test("internal links from the main pages all resolve", async ({ page, request }) => {
	const seen = new Set<string>();
	const broken: string[] = [];

	for (const entry of ["/", "/posts", "/projects", "/notes", "/docs"]) {
		await page.goto(entry);
		const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") ?? ""));
		for (const href of hrefs) {
			if (!href.startsWith("/") || href.startsWith("//")) {
				continue;
			}
			const path = href.split("#")[0] ?? "";
			if (!path || path.startsWith("/_emdash") || seen.has(path)) {
				continue;
			}
			seen.add(path);
			const res = await request.get(path, { maxRedirects: 5 });
			if (res.status() >= 400) {
				broken.push(`${path} -> ${res.status()} (linked from ${entry})`);
			}
		}
	}
	expect(seen.size).toBeGreaterThan(10);
	expect(broken).toEqual([]);
});
