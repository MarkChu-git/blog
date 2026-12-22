import { expect, test, type Page } from "@playwright/test";

import { TITLE } from "../support/seed-content";
import { watchErrors } from "./helpers";
import { open, POSTS } from "./interact-support";

const box = (page: Page) => page.getByRole("searchbox", { name: "Search posts" });
const results = (page: Page) => page.locator("main ol > li");

test.describe("the search page", () => {
	test("without a query it invites one, focuses the field, and lists nothing", async ({ page }) => {
		await open(page, "/search");
		await expect(page.getByText("Enter a search term to find posts.")).toBeVisible();
		await expect(box(page)).toBeFocused();
		await expect(box(page)).toHaveValue("");
		await expect(results(page)).toHaveCount(0);
	});

	test("is a real GET form: a labelled search field named q and a Search button", async ({
		page,
	}) => {
		await open(page, "/search");
		const form = page.getByRole("search");
		await expect(form).toHaveAttribute("method", /get/iu);
		await expect(form).toHaveAttribute("action", "/search");
		await expect(box(page)).toHaveAttribute("name", "q");
		await expect(box(page)).toHaveAttribute("type", "search");
		await expect(form.getByRole("button", { name: "Search" })).toHaveAttribute("type", "submit");
	});

	test("typing a query and pressing Enter loads the results for it", async ({ page }) => {
		await open(page, "/search");
		await box(page).fill("deploy");
		await box(page).press("Enter");
		await expect(page).toHaveURL(/\/search\?q=deploy$/u);
		await expect(page.getByText(/^\d+ results? for "deploy"$/u)).toBeVisible();
		await expect(box(page)).toHaveValue("deploy");
		await expect(page).toHaveTitle(/Search: deploy/u);
		await box(page).fill("static");
		await page.getByRole("button", { name: "Search" }).click();
		await expect(page).toHaveURL(/\/search\?q=static$/u);
		await expect(results(page).first()).toContainText(TITLE.post);
	});

	test("the number in the summary matches the number of results shown", async ({ page }) => {
		await open(page, "/search?q=deploy");
		const text = ((await page.getByText(/results? for "deploy"/u).textContent()) ?? "").trim();
		const count = Number(/^(\d+)/u.exec(text)?.[1]);
		expect(count).toBeGreaterThan(0);
		await expect(results(page)).toHaveCount(count);
		expect(text).toContain(count === 1 ? "1 result for" : "results for");
	});

	test("a query that matches nothing says so, with the query quoted", async ({ page }) => {
		await open(page, "/search?q=zzzzqq");
		await expect(page.getByText('No results for "zzzzqq"')).toBeVisible();
		await expect(results(page)).toHaveCount(0);
	});

	test("matching is case-insensitive and ignores surrounding spaces", async ({ page }) => {
		await open(page, "/search?q=deploy");
		const base = await results(page).count();
		await open(page, "/search?q=%20%20DEPLOY%20");
		await expect(results(page)).toHaveCount(base);
		await expect(page.getByText(/results? for "DEPLOY"/u)).toBeVisible();
	});

	test("a query of only spaces counts as no query", async ({ page }) => {
		await open(page, "/search?q=%20%20%20");
		await expect(page.getByText("Enter a search term to find posts.")).toBeVisible();
		await expect(results(page)).toHaveCount(0);
	});

	test("matches are highlighted and the snippet text is decoded, not shown as entities", async ({
		page,
	}) => {
		await open(page, "/search?q=static");
		const marks = page.locator("main mark");
		expect(await marks.count()).toBeGreaterThan(0);
		for (const text of await marks.allTextContents()) {
			expect(text.toLowerCase()).toContain("stat");
		}
		await expect(page.locator("main")).toContainText("There's a certain irony");
		await expect(page.locator("main")).not.toContainText("&#x27;");
		await expect(page.locator("main")).not.toContainText("&amp;");
	});

	test("searching for any post's exact title finds that post", async ({ page }) => {
		test.setTimeout(90_000);
		for (const post of POSTS) {
			await open(page, `/search?q=${encodeURIComponent(post.title)}`);
			await expect(results(page).first(), post.title).toBeVisible();
			await expect(page.locator(`main ol a[href="${post.path}"]`), post.title).toHaveCount(1);
		}
	});

	test("clicking a result opens that article", async ({ page }) => {
		await open(page, "/search?q=static");
		const first = results(page).first().getByRole("link");
		const href = await first.getAttribute("href");
		expect(href).toBeTruthy();
		await first.click();
		await expect(page).toHaveURL((url) => url.href.endsWith(href ?? ""));
		await expect(page.locator("h1")).toBeVisible();
	});

	test("Tab from the field goes to the button and then into the results; Enter opens one", async ({
		page,
	}) => {
		await open(page, "/search?q=static");
		await expect(box(page)).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(page.getByRole("button", { name: "Search" })).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(results(page).first().getByRole("link")).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/posts\//u);
	});
});

test.describe("odd and hostile queries", () => {
	const awkward = [
		'"unterminated',
		"AND",
		"OR",
		"NEAR(",
		"*",
		"a%b",
		"it's",
		"-static",
		"sta*",
		"(",
		'"',
		"日本語",
		"😀",
		"a&b=c#d",
		"<script>alert(1)</script>",
		"<img src=x onerror=alert(1)>",
	];

	test("none of them breaks the page: always a 200, the query shown back literally", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		const errors = watchErrors(page);
		let dialogs = 0;
		page.on("dialog", (d) => {
			dialogs += 1;
			void d.dismiss();
		});
		for (const q of awkward) {
			const res = await page.goto(`/search?q=${encodeURIComponent(q)}`);
			expect(res?.status(), q).toBe(200);
			await expect(box(page), q).toHaveValue(q);
			await expect(page.getByText(/^(\d+ results? for|No results for) /u), q).toBeVisible();
			await expect(page.getByText(/^(\d+ results? for|No results for) /u), q).toContainText(q);
			await expect(page.locator("main script, main img[src='x']"), q).toHaveCount(0);
		}
		expect(dialogs).toBe(0);
		expect(errors).toEqual([]);
	});

	test("a query that tries to close the <title> tag stays inside it", async ({ page }) => {
		const q = "</title><script>window.__xss=1</script>";
		await page.goto(`/search?q=${encodeURIComponent(q)}`);
		await expect(page).toHaveTitle(`Search: ${q} — Mark’s Blog`);
		expect(
			await page.evaluate(() => (globalThis as unknown as { __xss?: number }).__xss),
		).toBeUndefined();
		await expect(box(page)).toHaveValue(q);
	});

	test("a very long unbroken query does not push the page sideways on a phone", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 360, height: 740 });
		await page.goto(`/search?q=${"x".repeat(400)}`);
		await expect(page.getByText(/^No results for /u)).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(overflow).toBeLessThanOrEqual(1);
	});
});
