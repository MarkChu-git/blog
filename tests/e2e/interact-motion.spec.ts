import { expect, test, type Browser } from "@playwright/test";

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

	test("a cover's blocks change places under the pointer, except with reduced motion", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			const row = page.locator("[data-cover-host]").first();
			await row.scrollIntoViewIfNeeded();
			const layout = () =>
				row
					.locator(".cover-block")
					.evaluateAll((els) => els.map((el) => getComputedStyle(el).translate).join("|"));
			const rest = await layout();
			await row.hover();
			if (reduce) {
				await page.waitForTimeout(300);
				expect(await layout()).toBe(rest);
			} else {
				await expect.poll(layout).not.toBe(rest);
				await page.mouse.move(2, 2);
				await expect.poll(layout).toBe(rest);
			}
			await context.close();
		}
	});

	test("the cat can be thrown and comes back to its place, except with reduced motion", async ({
		browser,
		baseURL,
	}) => {
		for (const reduce of [false, true]) {
			const { context, page } = await withMotion(browser, baseURL, reduce);
			await open(page, "/");
			const cat = page.locator("[data-cat-toy]");
			// The load-in moves it; wait until it stands still. (Scroll-driven animations never finish.)
			await page.evaluate(() =>
				Promise.all(
					document
						.getAnimations()
						.filter((a) => a.timeline === document.timeline)
						.map((a) => a.finished),
				),
			);
			const home = await cat.boundingBox();
			const x = (home?.x ?? 0) + (home?.width ?? 0) / 2;
			const y = (home?.y ?? 0) + (home?.height ?? 0) / 2;
			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x + 120, y + 60, { steps: 6 });
			const held = await cat.evaluate((el) => (el as HTMLElement).style.transform);
			await page.mouse.up();
			expect(held === "", `reduce=${reduce}`).toBe(reduce);
			await expect.poll(() => cat.boundingBox()).toEqual(home);
			await context.close();
		}
	});
});

test.describe("the wall on the home page", () => {
	test("a key gives way under the pointer and the light follows it", async ({ page }) => {
		await open(page, "/");
		const face = page.locator(".wall-face");
		await face.scrollIntoViewIfNeeded();
		const box = await face.boundingBox();
		const [x, y] = [(box?.x ?? 0) + 60, (box?.y ?? 0) + 30];
		await page.mouse.move(x, y);
		await expect
			.poll(() =>
				page.evaluate(
					([px, py]) => {
						const key = document.elementFromPoint(px, py)?.closest(".key");
						return key ? Number(getComputedStyle(key).scale) : 1;
					},
					[x, y],
				),
			)
			.toBeLessThan(1);
		await expect(face).toHaveAttribute("data-near", "");
		expect(await face.evaluate((el) => el.style.getPropertyValue("--lx"))).toBe("60px");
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
			// Place on the page, not in the window: the page scrolls between rows.
			seen.push(Math.round((p?.y ?? 0) + (await page.evaluate(() => window.scrollY))));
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

	test("a list row and its article share their title and cover names, so both can morph", async ({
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
		const cover = onList.replace("title", "cover");
		await expect(page.locator(`[style*="${cover}"]`)).toHaveCount(1);
		await open(page, "/posts");
		await expect(page.locator(`[style*="${cover}"]`)).toHaveCount(1);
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
