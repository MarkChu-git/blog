import { expect, test } from "@playwright/test";

import { ARTICLE } from "./helpers";

const KB = 1024;

// JavaScript the browser downloads for a page (decoded size, which is what the
// parser pays for). Budgets sit a little above today's numbers: a failure means "look at what
// you just added". React is only on an article, for its contents list on a wide screen.
const BUDGETS: Record<string, number> = {
	"/": 25 * KB,
	[ARTICLE]: 300 * KB,
	"/projects": 25 * KB,
};

for (const [path, budget] of Object.entries(BUDGETS)) {
	test(`${path} stays within its JavaScript budget`, async ({ page }) => {
		let bytes = 0;
		const files: string[] = [];
		page.on("response", async (res) => {
			const url = res.url();
			if (!/\.js(\?|$)/u.test(url)) {
				return;
			}
			const body = await res.body().catch(() => null);
			if (body) {
				bytes += body.length;
				files.push(`${url.split("/").pop()} ${(body.length / KB).toFixed(0)}kB`);
			}
		});
		await page.goto(path);
		await page.waitForLoadState("networkidle");
		test.info().annotations.push({
			type: "js",
			description: `${(bytes / KB).toFixed(0)} kB in ${files.length} files`,
		});
		console.log(`${path}: ${(bytes / KB).toFixed(0)} kB JS in ${files.length} files`);
		expect(bytes, files.join(", ")).toBeLessThanOrEqual(budget);
	});
}

test("the command palette code is not loaded until it is opened", async ({ page }) => {
	const loaded: string[] = [];
	page.on("response", (res) => {
		if (/\.js(\?|$)/u.test(res.url())) {
			loaded.push(res.url().split("/").pop() ?? "");
		}
	});
	await page.goto("/posts");
	await page.waitForLoadState("networkidle");
	const before = loaded.length;
	await page.keyboard.press("Control+k");
	await expect(page.getByRole("dialog")).toBeVisible();
	expect(loaded.length, "opening the palette should fetch more JS").toBeGreaterThan(before);
});
