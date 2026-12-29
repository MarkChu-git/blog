import { devices, expect, test, type Browser, type Page } from "@playwright/test";

import { ARTICLE } from "../e2e/helpers";
import { CHECKED_ROUTES } from "../e2e/routes";
import { readDates, tapTargets } from "../support/audit";
import { horizontalOverflow, openPalette, watchUncaught } from "../support/stabilize";

async function phone(browser: Browser, baseURL: string | undefined) {
	const { defaultBrowserType: _ignored, ...pixel } = devices["Pixel 7"];
	const context = await browser.newContext({ ...pixel, baseURL });
	return { context, page: await context.newPage() };
}

test.describe("touch targets on a phone (WCAG 2.5.8)", () => {
	for (const path of CHECKED_ROUTES) {
		test(`${path} has no undersized, crowded tap targets`, async ({ browser, baseURL }) => {
			const { context, page } = await phone(browser, baseURL);
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			const report = await tapTargets(page);
			expect(report.crowded).toEqual([]);
			await context.close();
		});
	}

	test("the masthead's icon buttons are at least 24px and tappable", async ({
		browser,
		baseURL,
	}) => {
		const { context, page } = await phone(browser, baseURL);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const targets = [
			page.getByRole("link", { name: /^Search/u }),
			page.getByRole("button", { name: /^Theme:/u }),
		];
		for (const target of targets) {
			const box = await target.boundingBox();
			expect(box?.width).toBeGreaterThanOrEqual(24);
			expect(box?.height).toBeGreaterThanOrEqual(24);
		}
		await context.close();
	});

	test("tapping the theme toggle cycles the theme", async ({ browser, baseURL }) => {
		const { context, page } = await phone(browser, baseURL);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const toggle = page.getByRole("button", { name: /^Theme:/u });
		await toggle.tap();
		await expect(toggle).toHaveAttribute("aria-label", /^Theme: Light\./u);
		await toggle.tap();
		await expect(toggle).toHaveAttribute("aria-label", /^Theme: Dark\./u);
		await context.close();
	});

	test("tapping the search icon opens the palette and its options are comfortable to hit", async ({
		browser,
		baseURL,
	}) => {
		const { context, page } = await phone(browser, baseURL);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.getByRole("link", { name: /^Search/u }).tap();
		await expect(page.getByRole("dialog")).toBeVisible();
		const heights = await page
			.getByRole("option")
			.evaluateAll((os) => os.map((o) => o.getBoundingClientRect().height));
		expect(heights.length).toBeGreaterThan(3);
		for (const h of heights) {
			expect(h).toBeGreaterThanOrEqual(24);
		}
		const dialog = await page.getByRole("dialog").boundingBox();
		expect(dialog?.width ?? 999).toBeLessThanOrEqual(412);
		await context.close();
	});

	test("the copy button is shown without hover and is a big enough target", async ({
		browser,
		baseURL,
	}) => {
		const { context, page } = await phone(browser, baseURL);
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		const copy = page.locator(".code-copy").first();
		await copy.scrollIntoViewIfNeeded();
		await expect(copy).toHaveCSS("opacity", "1");
		const box = await copy.boundingBox();
		expect(box?.height).toBeGreaterThanOrEqual(24);
		await context.close();
	});

	test("the article on a phone has no hover-only information", async ({ browser, baseURL }) => {
		const { context, page } = await phone(browser, baseURL);
		await page.goto(ARTICLE);
		const hoverOnly = await page.evaluate(() => matchMedia("(hover: none)").matches);
		expect(hoverOnly).toBe(true);
		await expect(page.locator(".prose")).toBeVisible();
		expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
		await context.close();
	});
});

/** The whole text of the main region: covers the archive, which prints dates without <time>. */
const mainText = (page: Page) => page.locator("main").textContent();

test.describe("locale and time zone", () => {
	const VARIANTS = [
		{ locale: "en-US", timezoneId: "UTC" },
		{ locale: "en-GB", timezoneId: "Pacific/Kiritimati" }, // UTC+14
		{ locale: "de-DE", timezoneId: "America/Los_Angeles" },
		{ locale: "ja-JP", timezoneId: "Asia/Tokyo" },
		{ locale: "ar-EG", timezoneId: "Pacific/Pago_Pago" }, // UTC-11
		{ locale: "fr-CA", timezoneId: "Asia/Kolkata" }, // UTC+5:30
	];
	const DATED = [
		"/",
		"/posts",
		ARTICLE,
		"/notes",
		"/archive",
		"/category/development",
		"/series/inkstone-from-scratch",
	];

	for (const path of DATED) {
		test(`${path} shows the same dates whatever the visitor's locale and time zone`, async ({
			browser,
			baseURL,
		}) => {
			const baseline = await browser.newContext({ baseURL, ...VARIANTS[0] });
			const basePage = await baseline.newPage();
			await basePage.goto(path);
			await basePage.waitForLoadState("networkidle");
			const expected = await readDates(basePage);
			const expectedText = await mainText(basePage);
			await baseline.close();
			for (const variant of VARIANTS.slice(1)) {
				const context = await browser.newContext({ baseURL, ...variant });
				const page = await context.newPage();
				await page.goto(path);
				await page.waitForLoadState("networkidle");
				expect(await readDates(page), `${variant.locale} ${variant.timezoneId}`).toEqual(expected);
				expect(await mainText(page), `${variant.locale} ${variant.timezoneId}`).toBe(expectedText);
				await context.close();
			}
		});
	}

	for (const variant of VARIANTS) {
		test(`the page language stays English for ${variant.locale} in ${variant.timezoneId}`, async ({
			browser,
			baseURL,
		}) => {
			const context = await browser.newContext({ baseURL, ...variant });
			const page = await context.newPage();
			const errors = watchUncaught(page);
			await page.goto("/posts");
			await page.waitForLoadState("networkidle");
			await expect(page.locator("html")).toHaveAttribute("lang", "en");
			expect(await page.evaluate(() => new Intl.DateTimeFormat().resolvedOptions().locale)).toBe(
				variant.locale,
			);
			await expect(page.locator("h1").first()).toBeVisible();
			expect(errors).toEqual([]);
			await context.close();
		});
	}

	for (const path of ["/", ARTICLE, "/notes"]) {
		test(`${path}: each displayed date is the UTC date in its datetime attribute`, async ({
			page,
		}) => {
			await page.goto(path);
			const dates = await readDates(page);
			expect(dates.length).toBeGreaterThan(0);
			for (const { text, datetime } of dates) {
				const iso = new Date(datetime).toISOString().slice(0, 10);
				// The ring on the home page leaves out the year.
				const dated = /\d{4}/u.test(text) ? text : `${text}, ${iso.slice(0, 4)}`;
				const parsed = /^\d{4}-\d{2}-\d{2}$/u.test(text)
					? text
					: new Date(`${dated.replace(/^Last updated /u, "")} UTC`).toISOString().slice(0, 10);
				expect(parsed, `${text} vs ${datetime}`).toBe(iso);
			}
		});
	}

	test("every <time> has a machine-readable ISO datetime", async ({ page }) => {
		await page.goto("/posts");
		for (const { datetime } of await readDates(page)) {
			expect(datetime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/u);
			expect(Number.isNaN(Date.parse(datetime))).toBe(false);
		}
	});
});

test.describe("hostile and unusual input", () => {
	const PAYLOADS: Record<string, string> = {
		"4,000 characters": "a".repeat(4000),
		"Arabic and Hebrew (RTL)": "مرحبا بالعالم שלום עולם",
		"emoji, ZWJ sequences and flags": "👩‍👩‍👧‍👦🏳️‍🌈🇯🇵🧑🏽‍💻",
		"stacked combining marks": "Z̴̢̛͓a̸͎̐l̶̙͝g̷o̶ ̷t̴e̵x̸t̷",
		"script tags and event handlers":
			"<script>window.__x=1</script><img src=x onerror=window.__x=1>",
		"SQL injection": "'; DROP TABLE ec_posts;--",
		"full-text operators": '"unbalanced AND (OR * NEAR/2 ^ - +',
		"percent signs": "100% %00 %zz %",
		"bidi override and control characters": "abc\u202Edef\u200B\u200Dghi\u0007",
		"only whitespace": "      ",
		"case-folding oddities": "İSTANBUL ǅ ß ﬃ ᾈ",
		"a URL": "http://evil.example/?a=1&b=2#frag",
	};

	for (const [name, payload] of Object.entries(PAYLOADS)) {
		test(`the command palette copes with ${name}`, async ({ page }) => {
			const errors = watchUncaught(page);
			await page.setViewportSize({ width: 390, height: 800 });
			await page.goto("/");
			await page.waitForLoadState("networkidle");
			await openPalette(page);
			await page.keyboard.insertText(payload);
			await page.waitForTimeout(700);
			const dialog = page.getByRole("dialog");
			await expect(dialog).toBeVisible();
			const box = await dialog.boundingBox();
			expect(box?.width ?? 0).toBeLessThanOrEqual(390);
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
			expect(
				await page.evaluate(() => (globalThis as unknown as { __x?: number }).__x),
			).toBeUndefined();
			// Still usable: clearing the field brings the starter list back.
			await page.keyboard.press("Control+a");
			await page.keyboard.press("Backspace");
			await expect(page.getByRole("option", { name: "Archive" })).toBeVisible();
			expect(errors).toEqual([]);
		});

		test(`the /search page copes with ${name}`, async ({ page }) => {
			const errors = watchUncaught(page);
			const res = await page.goto(`/search?q=${encodeURIComponent(payload)}`);
			expect(res?.status()).toBeLessThan(500);
			await expect(page.locator("h1")).toBeVisible();
			await expect(page.getByRole("searchbox", { name: "Search posts" })).toBeVisible();
			expect(
				await page.evaluate(() => (globalThis as unknown as { __x?: number }).__x),
			).toBeUndefined();
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
			// The query is echoed back as a value, never interpreted as markup.
			expect(await page.locator("main script, main img[src='x']").count()).toBe(0);
			expect(errors).toEqual([]);
		});
	}

	for (const raw of [
		"/search?q=%",
		"/search?q=%E0%A4%A",
		"/search?q=",
		"/search?q=a&q=b",
		"/search?q[]=x",
		"/search?q=%00",
	]) {
		test(`GET ${raw} never produces a server error`, async ({ request }) => {
			const res = await request.get(raw, { failOnStatusCode: false });
			expect(res.status()).toBeLessThan(500);
		});
	}

	test("typing in the /search box and pressing Enter keeps the term in the field", async ({
		page,
	}) => {
		await page.goto("/search");
		const box = page.getByRole("searchbox", { name: "Search posts" });
		await box.fill("rendering wrote");
		await box.press("Enter");
		await expect(page).toHaveURL(/q=rendering(?:\+|%20)wrote/u);
		await expect(page.getByRole("searchbox", { name: "Search posts" })).toHaveValue(
			"rendering wrote",
		);
		await expect(
			page.getByRole("link", { name: /Rendering What You Wrote/u }).first(),
		).toBeVisible();
	});

	test("pasting a very long string into the /search field does not freeze the page", async ({
		page,
	}) => {
		await page.goto("/search");
		const box = page.getByRole("searchbox", { name: "Search posts" });
		await box.fill("word ".repeat(2000));
		await expect(box).toHaveValue(/^word/u);
		await expect(page.locator("h1")).toBeVisible();
	});
});
