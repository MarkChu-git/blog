import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";
import { MENU, open, POSTS_WITH_TOC } from "./interact-support";

const VIEWPORTS = [
	{ width: 360, height: 740, wide: false },
	{ width: 768, height: 1024, wide: false },
	{ width: 1024, height: 768, wide: false },
	{ width: 1440, height: 900, wide: true },
] as const;

const ARTICLE = POSTS_WITH_TOC[0]?.path ?? "/";

const box = async (page: Page, selector: string) => {
	const b = await page.locator(selector).first().boundingBox();
	return { x: b?.x ?? 0, y: b?.y ?? 0, width: b?.width ?? 0, height: b?.height ?? 0 };
};

test.describe("article layout at each breakpoint", () => {
	for (const vp of VIEWPORTS) {
		test(`${vp.width}px: ${vp.wide ? "three columns, body 680px between meta and contents" : "one column, side columns folded away"}`, async ({
			page,
		}) => {
			await page.setViewportSize({ width: vp.width, height: vp.height });
			await open(page, ARTICLE);
			const prose = await box(page, ".prose");
			const toc = page.locator(".branched-menu");
			const meta = page.getByRole("complementary", { name: "Post details" });
			if (vp.wide) {
				await expect(toc).toBeVisible();
				await expect(meta).toBeVisible();
				const tocBox = await box(page, ".branched-menu");
				const metaBox = await meta.boundingBox();
				expect(Math.round(prose.width)).toBe(680);
				expect((metaBox?.x ?? 0) + (metaBox?.width ?? 0)).toBeLessThanOrEqual(prose.x);
				expect(tocBox.x).toBeGreaterThanOrEqual(prose.x + prose.width);
				expect(tocBox.x + tocBox.width).toBeLessThanOrEqual(vp.width);
				// Roughly centred.
				expect(Math.abs(prose.x + prose.width / 2 - vp.width / 2)).toBeLessThan(120);
			} else {
				await expect(toc).toBeHidden();
				await expect(meta).toBeHidden();
				// Body fills the width minus the page padding, never more than 680px.
				expect(prose.width).toBeLessThanOrEqual(680);
				expect(prose.width).toBeGreaterThan(Math.min(680, vp.width) - 80);
				expect(prose.x).toBeGreaterThanOrEqual(8);
				expect(prose.x + prose.width).toBeLessThanOrEqual(vp.width - 8);
			}
		});
	}

	test("on a phone pictures go from edge to edge, and none in a row is cut", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, "/posts/every-block");
		const cover = await box(page, ".article-zoom");
		expect([cover.x, cover.width]).toEqual([0, 390]);
		const alone = await box(page, ".kg-image-card img");
		expect([alone.x, alone.width]).toEqual([0, 390]);
		// The words under it stay with the text.
		const caption = await page.locator(".kg-image-card figcaption").evaluate((element) => {
			const words = document.createRange();
			words.selectNodeContents(element);
			return words.getBoundingClientRect().left;
		});
		const text = await box(page, ".prose > p");
		expect(caption).toBeCloseTo(text.x, 0);
		const shapes = await page.locator(".kg-gallery-card img").evaluateAll((images) =>
			images.map((image) => {
				const { width, height } = image.getBoundingClientRect();
				const [w, h] = ["width", "height"].map((name) => Number(image.getAttribute(name)));
				return { width, cut: Math.abs(width / height - w / h) };
			}),
		);
		expect(shapes).toHaveLength(4);
		// What is said of one of them stands under it, in line with the text.
		const words = await page
			.locator(".kg-gallery-caption")
			.first()
			.evaluate((element) => {
				const range = document.createRange();
				range.selectNodeContents(element);
				const picture = element.parentElement?.querySelector("img")?.getBoundingClientRect();
				const { left, top } = range.getBoundingClientRect();
				return { left, isUnder: top >= (picture?.bottom ?? Infinity) };
			});
		expect(words.left).toBeCloseTo(text.x, 0);
		expect(words.isUnder).toBe(true);
		for (const { width, cut } of shapes) {
			// Two that lie flat would be small beside each other.
			expect(width).toBeCloseTo(390, 0);
			expect(cut).toBeLessThan(0.02);
		}
		// One narrower than the screen could only reach one edge of it: it stays with the text.
		await page.locator(".kg-image-card img").evaluate((image) => {
			image.style.setProperty("--width", "300px");
			image.style.width = "300px";
		});
		const narrow = await box(page, ".kg-image-card img");
		expect([narrow.x, narrow.width]).toEqual([text.x, 300]);
	});

	test("a name stays with its message, also under a reaction", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, "/posts/every-block");
		const reacted = ".conversation-conv-name + .conversation-conv-bubble--reacted";
		const name = await box(
			page,
			".conversation-conv-name:has(+ .conversation-conv-bubble--reacted)",
		);
		const message = await box(page, reacted);
		const reaction = await box(page, `${reacted} > .conversation-conv-react`);
		const under = name.y + name.height;
		expect(message.y - under).toBeGreaterThan(0);
		expect(message.y - under).toBeLessThan(10);
		// It is on the corner of the message, and on no letter of the name.
		expect(reaction.y).toBeLessThan(message.y);
		expect(reaction.y).toBeGreaterThan(under - 3);
	});

	test("a message that begins with a bracket starts where its second line does", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, "/posts/every-block");
		const lines = await page.locator(".conversation-conv-bubble > p[data-opens]").evaluate((p) => {
			const words = document.createRange();
			const text = p.firstChild as Text;
			// The first character after the bracket, and the first of the next line.
			const at = (i: number) => {
				words.setStart(text, i);
				words.setEnd(text, i + 1);
				return words.getBoundingClientRect();
			};
			const second = Array.from({ length: text.length }, (_, i) => i).findIndex(
				(i) => at(i).top > at(1).top + 8,
			);
			return {
				bracket: at(0),
				next: at(second),
				size: Number(getComputedStyle(p).fontSize.replace("px", "")),
			};
		});
		expect(lines.bracket.x + lines.size / 2).toBeCloseTo(lines.next.x, 0);
	});

	test("lines of Chinese end where the column does", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, "/zh/posts/designing-with-constraints");
		const paragraphs = page.locator(".prose > p");
		// `pretty` ends every line of a paragraph early in Safari, which this browser does not.
		await expect(paragraphs.first()).toHaveCSS("text-wrap", "wrap");
		const short = await paragraphs.evaluateAll((all) =>
			all.flatMap((p) => {
				const words = document.createRange();
				words.selectNodeContents(p);
				const ends = new Map<number, number>();
				for (const { bottom, right } of words.getClientRects()) {
					const line = Math.round(bottom / 8);
					ends.set(line, Math.max(ends.get(line) ?? 0, right));
				}
				const edge = p.getBoundingClientRect().right;
				return [...ends.values()].slice(0, -1).filter((end) => edge - end > 2);
			}),
		);
		expect(short).toEqual([]);
		await open(page, "/posts/designing-with-constraints");
		await expect(paragraphs.first()).toHaveCSS("text-wrap", "pretty");
	});

	test("the layout follows a live resize: contents appear when the window widens and go when it narrows", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, ARTICLE);
		const toc = page.locator(".branched-menu");
		await expect(toc).toBeVisible();
		await page.setViewportSize({ width: 900, height: 900 });
		await expect(toc).toBeHidden();
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			),
		).toBeLessThanOrEqual(1);
		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(toc).toBeVisible();
		// The scroll-spy still works after the round trip.
		await page.evaluate(() => {
			window.scrollTo({ top: 900, behavior: "instant" });
		});
		await expect(
			toc.locator("[aria-current='true'], .branched-menu__marker[data-on]").first(),
		).toBeAttached();
	});

	test("the contents column sticks to the screen while the article scrolls", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, ARTICLE);
		// The column starts level with the text, below the title.
		const { y: start } = await box(page, ".prose");
		const at = async (top: number) => {
			await page.evaluate((y) => {
				window.scrollTo({ top: y, behavior: "instant" });
			}, top);
			const menu = await box(page, ".branched-menu");
			return menu.y;
		};
		const early = await at(start + 200);
		const late = await at(start + 700);
		expect(early).toBeGreaterThan(0);
		expect(early).toBeLessThan(200);
		expect(late).toBeCloseTo(early, 0);
	});
});

test.describe("masthead and home at each breakpoint", () => {
	test("the masthead wraps on a phone but never overflows, and is a single row from tablet up", async ({
		page,
	}) => {
		for (const vp of VIEWPORTS) {
			await page.setViewportSize({ width: vp.width, height: vp.height });
			await open(page, "/");
			const rects = await page
				.getByRole("banner")
				.locator("a, button")
				.evaluateAll((els) =>
					els.map((el) => {
						const r = el.getBoundingClientRect();
						return { top: Math.round(r.top), right: r.right };
					}),
				);
			expect(Math.max(...rects.map((r) => r.right)), `${vp.width}px`).toBeLessThanOrEqual(vp.width);
			if (vp.width >= 600) {
				const rows = new Set(rects.map((r) => Math.round(r.top / 10)));
				expect(rows.size, `${vp.width}px: one row`).toBeLessThanOrEqual(2);
				const header = await box(page, "header");
				expect(header.height, `${vp.width}px`).toBeLessThan(110);
			}
		}
	});

	test("the home headline fits and nothing in the page sticks out past the right edge", async ({
		page,
	}) => {
		for (const vp of VIEWPORTS) {
			await page.setViewportSize({ width: vp.width, height: vp.height });
			await open(page, "/");
			const h1 = await box(page, "h1");
			expect(h1.x, `${vp.width}px`).toBeGreaterThanOrEqual(0);
			expect(h1.x + h1.width, `${vp.width}px`).toBeLessThanOrEqual(vp.width + 1);
			const wide = await page.evaluate(() =>
				[...document.querySelectorAll("main *")]
					.filter((el) => {
						const r = el.getBoundingClientRect();
						return (
							r.width > 0 &&
							r.right > window.innerWidth + 1 &&
							// Code and the ring of thoughts scroll sideways, each in a box that is checked too.
							!el.closest("[aria-hidden='true'], pre > *, [data-focus] > *")
						);
					})
					.map((el) => `${el.tagName}.${(el.getAttribute("class") ?? "").slice(0, 30)}`),
			);
			expect(wide, `${vp.width}px`).toEqual([]);
		}
	});

	test("body text is at least 16px so phones do not zoom on it", async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 740 });
		await open(page, ARTICLE);
		const size = await page
			.locator(".prose p")
			.first()
			.evaluate((el) => Number(getComputedStyle(el).fontSize.slice(0, -2)));
		expect(size).toBeGreaterThanOrEqual(16);
	});

	test("menu links are at least 24px tall on a phone (WCAG 2.5.8 target size)", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 360, height: 740 });
		await open(page, "/");
		for (const item of MENU) {
			const b = await page
				.getByRole("navigation", { name: "Primary" })
				.getByRole("link", { name: item.label, exact: true })
				.boundingBox();
			expect(b?.height ?? 0, item.label).toBeGreaterThanOrEqual(24);
		}
	});
});

test.describe("the series cards at each breakpoint", () => {
	// Two only where each has room for its list of posts (24rem).
	const expectedColumns: Record<number, number> = { 360: 1, 768: 1, 1024: 2, 1440: 2 };
	for (const vp of VIEWPORTS) {
		test(`${vp.width}px: ${expectedColumns[vp.width]} column(s) of cards, none narrower than 280px`, async ({
			page,
		}) => {
			await page.setViewportSize({ width: vp.width, height: vp.height });
			await open(page, "/series");
			const cards = await page
				.locator("[data-series-card]")
				.evaluateAll((els) =>
					els
						.map((el) => el.getBoundingClientRect())
						.map((r) => ({ x: Math.round(r.left), w: r.width, right: r.right })),
				);
			expect(cards.length).toBeGreaterThan(1);
			expect(new Set(cards.map((c) => c.x)).size).toBe(expectedColumns[vp.width]);
			for (const c of cards) {
				expect(c.w).toBeGreaterThanOrEqual(280);
				expect(c.right).toBeLessThanOrEqual(vp.width);
			}
		});
	}
});

test.describe("a phone with a touch screen (Pixel 7 class)", () => {
	test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });

	test("copy buttons are visible without hovering and a tap copies", async ({ page, context }) => {
		await open(page, PATH.article);
		const copy = page.locator(".code-copy").first();
		await copy.scrollIntoViewIfNeeded();
		await expect(copy).toHaveCSS("opacity", "1");
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await copy.tap();
		await expect(copy).toHaveText("Copied");
	});

	test("tapping the title of a series card opens the series, and a row of it opens that post", async ({
		page,
	}) => {
		await open(page, "/series");
		const card = page.locator("[data-series-card]").first();
		await card.getByRole("heading").getByRole("link").tap();
		await expect(page).toHaveURL(/\/series\/[a-z-]+$/u);
		await open(page, "/series");
		const area = await card.getByRole("listitem").last().boundingBox();
		// Anywhere in the row, not only on its words.
		await page.touchscreen.tap(
			(area?.x ?? 0) + (area?.width ?? 0) - 12,
			(area?.y ?? 0) + (area?.height ?? 0) / 2,
		);
		await expect(page).toHaveURL(/\/posts\/[a-z0-9-]+$/u);
	});

	test("the palette opens from the search icon and Escape-less dismissal works by tapping outside", async ({
		page,
	}) => {
		await open(page, "/");
		await page.getByRole("link", { name: "Search (⌘K)" }).tap();
		const dialog = page.getByRole("dialog", { name: "Search and commands" });
		await expect(dialog).toBeVisible();
		// Dismissal handlers are wired once the dialog has focused its search field.
		await expect(dialog.getByRole("combobox", { name: "Search commands" })).toBeFocused();
		await dialog.evaluate((el) =>
			Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
		);
		await page.touchscreen.tap(4, 4);
		await expect(dialog).toBeHidden();
	});
});
