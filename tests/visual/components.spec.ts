import { expect, test, type Page } from "@playwright/test";

import { ARTICLE } from "../e2e/helpers";
import { TITLE } from "../support/seed-content";
import { openPalette, openStable, THEMES, type Theme } from "../support/stabilize";

const WIDE_ARTICLE = 1100;

const VARIANTS = {
	note: { glyph: "i", label: "Note" },
	tip: { glyph: "✓", label: "Tip" },
	warning: { glyph: "!", label: "Warning" },
	danger: { glyph: "!", label: "Danger" },
} as const;

/**
 * The seed has one callout. The other tones are cloned from it with the class, glyph and label the
 * real Callout.astro would emit, so the component's own scoped styles are what get captured.
 */
async function showCallout(page: Page, variant: keyof typeof VARIANTS) {
	const { glyph, label } = VARIANTS[variant];
	await page.evaluate(
		({ variant: v, glyph: g, label: l }) => {
			const source = document.querySelector<HTMLElement>("aside.callout");
			const icon = source?.querySelector(".callout-icon");
			const text = source?.querySelector(".callout-label");
			if (!source || !icon || !text) {
				throw new Error("no callout in the article");
			}
			source.className = `callout callout--${v}`;
			icon.textContent = g;
			text.textContent = l;
			source.dataset.visualTarget = "";
		},
		{ variant, glyph, label },
	);
	return page.locator("[data-visual-target]");
}

for (const theme of THEMES) {
	test.describe(`components (${theme})`, () => {
		test.describe("callouts", () => {
			for (const variant of Object.keys(VARIANTS) as (keyof typeof VARIANTS)[]) {
				test(`the ${variant} callout`, async ({ page }) => {
					await openStable(page, ARTICLE, theme);
					const callout = await showCallout(page, variant);
					await callout.scrollIntoViewIfNeeded();
					await expect(callout).toHaveScreenshot(`callout-${variant}-${theme}.webp`);
				});
			}
		});

		test.describe("code blocks", () => {
			test("the code block at rest", async ({ page }) => {
				await openStable(page, ARTICLE, theme);
				const block = page.locator(".code-block").first();
				await block.scrollIntoViewIfNeeded();
				await page.mouse.move(0, 0);
				await expect(block).toHaveScreenshot(`code-block-${theme}.webp`);
			});

			test("the code block with its copy button revealed", async ({ page }) => {
				await openStable(page, ARTICLE, theme);
				const block = page.locator(".code-block").first();
				await block.scrollIntoViewIfNeeded();
				await block.hover();
				await expect(block.locator(".code-copy")).toHaveCSS("opacity", "1");
				await expect(block).toHaveScreenshot(`code-block-hover-${theme}.webp`);
			});

			test("inline code inside prose", async ({ page }) => {
				await openStable(page, ARTICLE, theme);
				const paragraph = page.locator(".prose p:has(code)").first();
				await paragraph.scrollIntoViewIfNeeded();
				await expect(paragraph).toHaveScreenshot(`inline-code-${theme}.webp`);
			});
		});

		test("the pull quote", async ({ page }) => {
			await openStable(page, ARTICLE, theme);
			await page.evaluate(() => {
				const quote = document.createElement("blockquote");
				quote.dataset.visualTarget = "";
				const p = document.createElement("p");
				p.textContent =
					"Simplicity is the result of understanding a problem well enough to solve it cleanly.";
				quote.appendChild(p);
				const first = document.querySelector(".prose p");
				first?.parentElement?.insertBefore(quote, first.nextSibling);
			});
			const quote = page.locator("[data-visual-target]");
			await quote.scrollIntoViewIfNeeded();
			await expect(quote).toHaveScreenshot(`pull-quote-${theme}.webp`);
		});

		test("tag chips", async ({ page }) => {
			await openStable(page, "/tag/webdev", theme);
			const chips = page.locator("a[href^='/tag/']").first().locator("..");
			await chips.scrollIntoViewIfNeeded();
			await expect(chips).toHaveScreenshot(`tag-chips-${theme}.webp`);
		});

		test.describe("project card", () => {
			test("at rest", async ({ page }) => {
				await openStable(page, "/projects", theme);
				const card = page.locator(".spotlight-card").first();
				await page.mouse.move(0, 0);
				await expect(card).toHaveScreenshot(`project-card-${theme}.webp`);
			});

			test("hovered: the spotlight follows the pointer", async ({ page, isMobile }) => {
				test.skip(isMobile, "hover does not exist on touch devices");
				await openStable(page, "/projects", theme);
				const card = page.locator(".spotlight-card").first();
				await card.hover({ position: { x: 120, y: 70 } });
				await expect(card).toHaveScreenshot(`project-card-hover-${theme}.webp`);
			});
		});

		test.describe("command palette", () => {
			test("open with the starter list", async ({ page }) => {
				await openStable(page, "/", theme);
				await openPalette(page);
				const dialog = page.getByRole("dialog");
				await expect(dialog).toBeVisible();
				await expect(page.getByRole("option", { name: "Archive" })).toBeVisible();
				await expect(dialog).toHaveScreenshot(`palette-open-${theme}.webp`);
			});

			test("open with search results", async ({ page }) => {
				await openStable(page, "/", theme);
				await openPalette(page);
				await page.keyboard.type("static", { delay: 20 });
				await expect(page.getByRole("option", { name: TITLE.post })).toBeVisible();
				await expect(page.getByRole("dialog")).toHaveScreenshot(`palette-results-${theme}.webp`);
			});

			test("open with nothing found", async ({ page }) => {
				await openStable(page, "/", theme);
				await openPalette(page);
				await page.keyboard.type("zzzzqqqq", { delay: 20 });
				await expect(page.locator(".astryx-command-palette-empty")).toBeVisible();
				await expect(page.getByRole("dialog")).toHaveScreenshot(`palette-empty-${theme}.webp`);
			});
		});

		test.describe("table of contents", () => {
			test("collapsed", async ({ page, viewport }) => {
				test.skip((viewport?.width ?? 0) < WIDE_ARTICLE, "the TOC gutter exists from 1100px");
				await openStable(page, ARTICLE, theme);
				await expect(page.locator(".branched-menu")).toHaveScreenshot(`toc-${theme}.webp`);
			});

			test("with a section opened", async ({ page, viewport }) => {
				test.skip((viewport?.width ?? 0) < WIDE_ARTICLE, "the TOC gutter exists from 1100px");
				await openStable(page, ARTICLE, theme);
				const heads = page.locator(".branched-menu__head");
				await heads.nth(3).click();
				await page.evaluate(() => {
					window.scrollTo(0, 0);
				});
				await expect(page.locator(".branched-menu")).toHaveScreenshot(`toc-open-${theme}.webp`);
			});
		});

		test.describe("theme toggle", () => {
			const states = ["Auto", "Light", "Dark"] as const;
			for (const state of states) {
				test(`shows the ${state} state`, async ({ page }) => {
					await openStable(page, "/", theme);
					const toggle = page.getByRole("button", { name: /^Theme:/u });
					// system -> light -> dark -> system, however many clicks get us there.
					for (let i = 0; i < 3; i++) {
						const label = await toggle.getAttribute("aria-label");
						if (label?.startsWith(`Theme: ${state}.`)) {
							break;
						}
						await toggle.click();
					}
					await expect(toggle).toHaveAttribute(
						"aria-label",
						new RegExp(`^Theme: ${state}\\.`, "u"),
					);
					await page.mouse.move(0, 0);
					await expect(toggle).toHaveScreenshot(
						`theme-toggle-${state.toLowerCase()}-${theme}.webp`,
					);
				});
			}
		});

		test.describe("chrome", () => {
			test("the masthead", async ({ page }) => {
				await openStable(page, "/posts", theme);
				await expect(page.getByRole("banner")).toHaveScreenshot(`masthead-${theme}.webp`);
			});

			test("the masthead with keyboard focus on the first nav link", async ({ page }) => {
				await openStable(page, "/posts", theme);
				await page.keyboard.press("Tab");
				await page.keyboard.press("Tab");
				await expect(page.getByRole("banner")).toHaveScreenshot(`masthead-focus-${theme}.webp`);
			});

			test("the footer", async ({ page }) => {
				await openStable(page, "/posts", theme);
				const footer = page.getByRole("contentinfo");
				await footer.scrollIntoViewIfNeeded();
				await expect(footer).toHaveScreenshot(`footer-${theme}.webp`);
			});

			test("the search form with focus", async ({ page }) => {
				await openStable(page, "/search", theme);
				await page.getByRole("searchbox").focus();
				await expect(page.getByRole("search")).toHaveScreenshot(`search-form-focus-${theme}.webp`);
			});

			test("the comment form", async ({ page }) => {
				await openStable(page, ARTICLE, theme);
				const comments = page.locator(".ec-comments");
				await comments.scrollIntoViewIfNeeded();
				await expect(comments).toHaveScreenshot(`comments-${theme}.webp`);
			});
		});
	});
}

/** Both themes for one element: they must differ (the theme actually applies). */
test("light and dark renders of the same page are not identical", async ({ browser }, testInfo) => {
	const shots: Buffer[] = [];
	for (const theme of ["light", "dark"] as Theme[]) {
		const context = await browser.newContext({
			...testInfo.project.use,
			baseURL: testInfo.project.use.baseURL,
		});
		const page = await context.newPage();
		await openStable(page, "/posts", theme);
		shots.push(await page.screenshot());
		await context.close();
	}
	expect(shots[0]?.equals(shots[1] ?? Buffer.alloc(0))).toBe(false);
});
