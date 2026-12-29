import { expect, test, type Page } from "@playwright/test";

import { ARTICLE } from "../e2e/helpers";
import { CHECKED_ROUTES } from "../e2e/routes";
import { clippedText, spyOnViewTransitions, viewTransitions } from "../support/audit";
import { brightness, contrastIssues } from "../support/contrast";
import { PATH } from "../support/picks";
import { SAMPLE_ROUTES } from "../support/routes";
import { describeOverflow, horizontalOverflow, px, watchUncaught } from "../support/stabilize";

async function load(page: Page, path: string) {
	const res = await page.goto(path);
	expect(res?.status(), `status of ${path}`).toBe(200);
	await page.waitForLoadState("networkidle");
}

test.describe("forced colors (Windows High Contrast)", () => {
	test.use({ forcedColors: "active" });

	for (const path of SAMPLE_ROUTES) {
		test(`${path} stays legible and keeps a focus indicator`, async ({ page }) => {
			const errors = watchUncaught(page);
			await load(page, path);
			expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
			await expect(page.locator("h1").first()).toBeVisible();
			expect(await contrastIssues(page, { limit: 6 })).toEqual([]);
			await page.keyboard.press("Tab");
			const focus = await page.evaluate(() => {
				const el = document.activeElement;
				if (!el || el === document.body) {
					return null;
				}
				const style = getComputedStyle(el);
				return { style: style.outlineStyle, width: style.outlineWidth };
			});
			expect(focus?.style).not.toBe("none");
			expect(px(focus?.width ?? "0px")).toBeGreaterThan(0);
			expect(errors).toEqual([]);
		});
	}

	test("icon buttons draw with currentColor so the system palette reaches them", async ({
		page,
	}) => {
		await load(page, "/");
		const strokes = await page.evaluate(() =>
			[...document.querySelectorAll("header svg")].map((s) => getComputedStyle(s).stroke),
		);
		expect(strokes.length).toBeGreaterThanOrEqual(2);
		for (const stroke of strokes) {
			expect(stroke).not.toBe("none");
		}
	});

	test("the copy button keeps a visible edge", async ({ page }) => {
		await load(page, ARTICLE);
		const border = await page
			.locator(".code-copy")
			.first()
			.evaluate((b) => getComputedStyle(b).borderTopWidth);
		expect(px(border)).toBeGreaterThan(0);
	});

	test("the current nav item is still marked without relying on colour alone", async ({ page }) => {
		await load(page, "/posts");
		// The mark is a border, which forced colours keep; a background would be dropped.
		const mark = page.getByRole("navigation", { name: "Primary" }).locator("li [aria-hidden]");
		await expect(mark).toHaveCount(1);
		const border = await mark.evaluate((el) => getComputedStyle(el).borderBottomWidth);
		expect(px(border)).toBeGreaterThanOrEqual(2);
	});

	test("callouts keep their label text, so tone is not carried by colour alone", async ({
		page,
	}) => {
		await load(page, ARTICLE);
		await expect(page.locator(".callout-label").first()).toBeVisible();
		await expect(page.locator(".callout-label").first()).not.toBeEmpty();
	});

	test("links are underlined or otherwise distinguishable inside prose", async ({ page }) => {
		await load(page, ARTICLE);
		// Add a link the way a post would render it, wherever the post has none.
		await page.evaluate(() => {
			const a = document.createElement("a");
			a.href = "/posts";
			a.textContent = "a link inside the article";
			a.dataset.injected = "";
			document.querySelector(".prose p")?.appendChild(a);
		});
		const link = page.locator("[data-injected]");
		await expect(link).toBeVisible();
		const deco = await link.evaluate((a) => getComputedStyle(a).textDecorationLine);
		expect(deco).toContain("underline");
	});
});

test.describe("prefers-contrast: more", () => {
	for (const scheme of ["light", "dark"] as const) {
		for (const path of ["/", "/posts", ARTICLE, "/series", PATH.docDeploy]) {
			test(`${path} meets AA everywhere and AAA for body copy (${scheme})`, async ({ page }) => {
				await page.emulateMedia({ colorScheme: scheme, contrast: "more" });
				await load(page, path);
				expect(await page.evaluate(() => matchMedia("(prefers-contrast: more)").matches)).toBe(
					true,
				);
				const issues = await contrastIssues(page, { strictSelector: "main p, h1", strictRatio: 7 });
				expect(issues).toEqual([]);
			});
		}
	}
});

test.describe("colour scheme x motion preference", () => {
	const SCHEMES = ["light", "dark"] as const;
	const MOTIONS = ["reduce", "no-preference"] as const;
	for (const scheme of SCHEMES) {
		for (const motion of MOTIONS) {
			for (const path of ["/", "/posts", ARTICLE, "/series", "/search"]) {
				test(`${path} with ${scheme} + ${motion}`, async ({ page }) => {
					const errors = watchUncaught(page);
					await page.emulateMedia({ colorScheme: scheme, reducedMotion: motion });
					await load(page, path);
					// Colour: the OS preference decides when no explicit theme is stored.
					await expect(page.locator("html")).toHaveCSS("color-scheme", new RegExp(scheme, "u"));
					// The page shell is the element that owns <main>; it paints the theme background.
					const shell = await brightness(page, "div:has(> main)", "backgroundColor");
					if (scheme === "dark") {
						expect(shell).toBeLessThan(128);
					} else {
						expect(shell).toBeGreaterThan(128);
					}
					// Motion: with "reduce" nothing keeps moving or fades in after load.
					await page.waitForTimeout(800);
					const motionState = await page.evaluate(() => ({
						// Scroll-linked animations (the reading-progress bar) move with the user's own
						// scrolling, not with time, so they are not "motion" in the WCAG 2.3.3 sense.
						running: document
							.getAnimations()
							.filter(
								(a) =>
									a.playState === "running" &&
									!(a instanceof CSSTransition) &&
									a.timeline === document.timeline,
							).length,
						enter: [...document.querySelectorAll("[data-enter]")].map(
							(e) => getComputedStyle(e).animationName,
						),
						smooth: getComputedStyle(document.documentElement).scrollBehavior,
					}));
					if (motion === "reduce") {
						expect(motionState.running).toBe(0);
						for (const name of motionState.enter) {
							expect(name).toBe("none");
						}
						expect(motionState.smooth).not.toBe("smooth");
					} else {
						expect(motionState.smooth).toBe("smooth");
					}
					expect(errors).toEqual([]);
				});
			}
		}
	}

	test("with motion allowed, the home page's load-in animation is wired up", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/");
		const names = await page.evaluate(() =>
			[...document.querySelectorAll("[data-enter]")].map((e) => getComputedStyle(e).animationName),
		);
		expect(names.length).toBeGreaterThan(0);
		expect(names).toContain("enter");
	});

	test("with reduced motion, the theme toggle switches instantly (no view transition)", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await load(page, "/");
		await spyOnViewTransitions(page);
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		expect(await viewTransitions(page)).toBe(0);
	});

	test("with motion allowed, the theme toggle uses a view transition", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await load(page, "/");
		const supports = await page.evaluate(() => "startViewTransition" in document);
		test.skip(!supports, "View Transitions API unavailable in this engine");
		await spyOnViewTransitions(page);
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		expect(await viewTransitions(page)).toBe(1);
	});
});

test.describe("print", () => {
	const A4 = { width: 794, height: 1123 };

	for (const path of SAMPLE_ROUTES) {
		test(`${path} prints its content with no sideways overflow`, async ({ page }) => {
			await page.setViewportSize(A4);
			await load(page, path);
			await page.emulateMedia({ media: "print" });
			await expect(page.locator("h1").first()).toBeVisible();
			await expect(page.locator("main")).toContainText(/\S{3,}/u);
			expect(await horizontalOverflow(page), await describeOverflow(page)).toBeLessThanOrEqual(1);
		});
	}

	test("code blocks do not break the page width when printed", async ({ page }) => {
		await page.setViewportSize(A4);
		await load(page, ARTICLE);
		await page.emulateMedia({ media: "print" });
		const widest = await page.$$eval(".code-block", (blocks) =>
			Math.max(...blocks.map((b) => b.getBoundingClientRect().right)),
		);
		expect(widest).toBeLessThanOrEqual(A4.width);
	});
});

test.describe("reflow at 400% zoom (a 320 CSS px wide window, WCAG 1.4.10)", () => {
	for (const path of CHECKED_ROUTES) {
		test(`${path} needs no horizontal scrolling`, async ({ page }) => {
			await page.setViewportSize({ width: 320, height: 256 });
			await load(page, path);
			const overflow = await horizontalOverflow(page);
			const culprits = overflow > 1 ? await describeOverflow(page) : "";
			expect(overflow, culprits).toBeLessThanOrEqual(1);
			await expect(page.locator("h1").first()).toBeVisible();
		});
	}
});

test.describe("reflow at 200% zoom (a 640 CSS px wide window)", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} needs no horizontal scrolling and keeps its nav`, async ({ page }) => {
			await page.setViewportSize({ width: 640, height: 512 });
			await load(page, path);
			expect(await horizontalOverflow(page), await describeOverflow(page)).toBeLessThanOrEqual(1);
			await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
		});
	}
});

test.describe("text resized to 200% (WCAG 1.4.4)", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} scales with the root font size and does not overflow`, async ({ page }) => {
			await page.setViewportSize({ width: 1024, height: 768 });
			await load(page, path);
			const size = () =>
				page
					.locator("main p, main h1")
					.first()
					.evaluate((e) => getComputedStyle(e).fontSize);
			const before = px(await size());
			await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
			const after = px(await size());
			// Sizes are in rem, so a bigger root means bigger text: nothing is pinned in px.
			expect(after).toBeGreaterThan(before * 1.5);
			expect(await horizontalOverflow(page), await describeOverflow(page)).toBeLessThanOrEqual(1);
			await expect(page.locator("h1").first()).toBeVisible();
		});
	}
});

test.describe("text spacing overrides (WCAG 1.4.12)", () => {
	const SPACING = `
		* {
			line-height: 1.5 !important;
			letter-spacing: 0.12em !important;
			word-spacing: 0.16em !important;
		}
		p { margin-bottom: 2em !important; }
	`;

	for (const path of CHECKED_ROUTES) {
		test(`${path} shows all its text on a phone-width screen`, async ({ page }) => {
			await page.setViewportSize({ width: 390, height: 844 });
			await load(page, path);
			await page.addStyleTag({ content: SPACING });
			expect(await clippedText(page)).toEqual([]);
			expect(await horizontalOverflow(page), await describeOverflow(page)).toBeLessThanOrEqual(1);
		});
	}

	for (const path of SAMPLE_ROUTES) {
		test(`${path} shows all its text on a desktop screen`, async ({ page }) => {
			await load(page, path);
			await page.addStyleTag({ content: SPACING });
			expect(await clippedText(page)).toEqual([]);
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
		});
	}
});
