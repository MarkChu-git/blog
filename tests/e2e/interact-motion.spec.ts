import { expect, test, type Browser, type Page } from "@playwright/test";

import { SLUG } from "../support/seed-content";
import { watchErrors } from "./helpers";
import { open, POSTS } from "./interact-support";

async function withMotion(browser: Browser, baseURL: string | undefined, reduce: boolean) {
	const context = await browser.newContext({
		baseURL,
		viewport: { width: 1440, height: 900 },
		reducedMotion: reduce ? "reduce" : "no-preference",
	});
	return { context, page: await context.newPage() };
}

const frame = async (page: Page) => {
	const canvas = page.locator(".aurora-canvas");
	await canvas.scrollIntoViewIfNeeded();
	const shot = await canvas.screenshot();
	return shot.toString("base64");
};

test.describe("prefers-reduced-motion", () => {
	test("smooth scrolling follows the preference: on when motion is allowed, off when reduced", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			const behavior = await page.evaluate(
				() => getComputedStyle(document.documentElement).scrollBehavior,
			);
			expect(behavior, `reduce=${reduce}`).toBe(reduce ? "auto" : "smooth");
			await context.close();
		}
	});

	test("the load-in animation runs normally and is switched off with reduced motion", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await page.goto("/");
			const names = await page
				.locator("[data-enter]")
				.evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
			expect(names.length).toBeGreaterThan(1);
			for (const name of names) {
				expect(name, `reduce=${reduce}`).toBe(reduce ? "none" : "enter");
			}
			await context.close();
		}
	});

	test("the glide highlight only slides when motion is allowed; with reduced motion it just fades", async ({
		browser,
		baseURL,
	}) => {
		const transitionProps: Record<string, string> = {};
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			transitionProps[String(reduce)] = await page
				.locator(".glide-pill")
				.first()
				.evaluate((el) => getComputedStyle(el).transitionProperty);
			await context.close();
		}
		expect(transitionProps.false).toContain("transform");
		expect(transitionProps.true).not.toContain("transform");
		expect(transitionProps.true).toContain("opacity");
	});

	test("the aurora backdrop stands still with reduced motion and moves without it", async ({
		browser,
		baseURL,
	}) => {
		const quiet = await withMotion(browser, baseURL, true);
		await open(quiet.page, "/");
		if ((await quiet.page.locator(".aurora-canvas").count()) === 0) {
			await quiet.context.close();
			test.skip(true, "this browser has no WebGL2, so the backdrop is not mounted");
			return;
		}
		await quiet.page.waitForTimeout(800);
		const a = await frame(quiet.page);
		await quiet.page.waitForTimeout(1200);
		expect(await frame(quiet.page)).toBe(a);
		await quiet.context.close();

		const lively = await withMotion(browser, baseURL, false);
		await open(lively.page, "/");
		const first = await frame(lively.page);
		await expect
			.poll(async () => (await frame(lively.page)) !== first, { timeout: 8000 })
			.toBe(true);
		await lively.context.close();
	});
});

test.describe("glide highlight on the home page", () => {
	test("one pill follows the pointer from row to row and hides when it leaves", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await open(page, "/");
		const rows = page.locator("[data-glide] [data-glide-item]");
		const count = await rows.count();
		expect(count).toBeGreaterThanOrEqual(3);
		const pill = page.locator("[data-glide] .glide-pill");
		await expect(pill).toHaveCount(1);
		await expect(pill).toHaveCSS("opacity", "0");

		const seen: number[] = [];
		for (const i of [0, 2, count - 1]) {
			const row = rows.nth(i);
			await row.scrollIntoViewIfNeeded();
			// Let scroll-reveal and layout shifts finish so the pill measures the settled row.
			let last = -1;
			await expect
				.poll(async () => {
					const current = await row.boundingBox();
					const y = current?.y ?? -2;
					const steady = y === last;
					last = y;
					return steady;
				})
				.toBe(true);
			const box = await row.boundingBox();
			await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + (box?.height ?? 0) / 2);
			await page.mouse.move((box?.x ?? 0) + 44, (box?.y ?? 0) + (box?.height ?? 0) / 2);
			await expect(pill).toHaveCSS("opacity", "1");
			// Settled when the pill's top edge sits on the row's top edge.
			await expect
				.poll(async () => {
					const p = await pill.boundingBox();
					const r = await row.boundingBox();
					return Math.abs((p?.y ?? 0) - (r?.y ?? 0));
				})
				.toBeLessThan(2);
			const p = await pill.boundingBox();
			const r = await row.boundingBox();
			expect(Math.abs((p?.height ?? 0) - (r?.height ?? 0))).toBeLessThan(2);
			seen.push(Math.round(p?.y ?? 0));
		}
		expect(new Set(seen).size, "the pill moved to a different place each time").toBe(3);

		await page.mouse.move(2, 2);
		await expect(pill).toHaveCSS("opacity", "0");
		expect(errors).toEqual([]);
	});

	test("keyboard focus drives the pill too, and losing focus hides it", async ({ page }) => {
		await open(page, "/");
		const pill = page.locator("[data-glide] .glide-pill");
		const link = page.locator("[data-glide] [data-glide-item] a").nth(1);
		await link.scrollIntoViewIfNeeded();
		// Any key press puts the page in keyboard modality, so the focus below is :focus-visible.
		await page.keyboard.press("Tab");
		await link.focus();
		await expect(link).toBeFocused();
		await expect(pill).toHaveCSS("opacity", "1");
		await link.evaluate((el) => {
			(el as HTMLElement).blur();
		});
		await expect(pill).toHaveCSS("opacity", "0");
	});
});

test.describe("page transitions", () => {
	test("pages opt into cross-document view transitions, the masthead stays put during them", async ({
		page,
	}) => {
		await open(page, "/");
		const css = await page.evaluate(() => {
			const texts: string[] = [];
			const collect = (rules: CSSRuleList) => {
				for (const rule of rules) {
					texts.push(rule.cssText);
					if ("cssRules" in rule) {
						collect((rule as CSSGroupingRule).cssRules);
					}
				}
			};
			for (const sheet of document.styleSheets) {
				try {
					collect(sheet.cssRules);
				} catch {
					// cross-origin sheet: unreadable, and not ours
				}
			}
			return texts.join("\n");
		});
		expect(css).toMatch(/@view-transition\s*\{\s*navigation:\s*auto/u);
		expect(css).toMatch(/view-transition-group\(masthead\)/u);
		expect(
			await page.getByRole("banner").evaluate((el) => getComputedStyle(el).viewTransitionName),
		).toBe("masthead");
	});

	test("a list row and its article share a title transition name, so the title can morph", async ({
		page,
	}) => {
		const post = POSTS.find((p) => p.slug === SLUG.post) ?? POSTS[0];
		const nameOf = (selector: string) =>
			page
				.locator(selector)
				.first()
				.evaluate((el) => {
					for (let node: Element | null = el; node; node = node.parentElement) {
						const name = getComputedStyle(node).viewTransitionName;
						if (name !== "none") {
							return name;
						}
					}
					return "none";
				});
		await open(page, "/posts");
		const onList = await nameOf(`main a[href="${post.path}"]`);
		expect(onList).toMatch(/^post-title-/u);
		await open(page, post.path);
		expect(await nameOf("h1")).toBe(onList);
	});

	test("every list row has its own transition name (no two rows collide)", async ({ page }) => {
		await open(page, "/posts");
		const names = await page.locator("main a[href^='/posts/']").evaluateAll((els) =>
			els.flatMap((el) => {
				for (
					let node: Element | null = el;
					node && node.tagName !== "MAIN";
					node = node.parentElement
				) {
					const name = getComputedStyle(node).viewTransitionName;
					if (name !== "none") {
						return [name];
					}
				}
				return [];
			}),
		);
		expect(names.length).toBeGreaterThanOrEqual(POSTS.length);
		expect(new Set(names).size).toBe(names.length);
	});
});
