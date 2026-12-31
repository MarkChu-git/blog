import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";
import { watchErrors } from "./helpers";
import {
	CALLOUTS,
	CODE_PAGES,
	open,
	POSTS,
	POSTS_WITH_TOC,
	type Article,
} from "./interact-support";

const toc = (page: Page) => page.locator(".branched-menu");

/** The branched menu groups each h2 with the h3s that follow it. */
function expectedSections(post: Article) {
	const out: { label: string; kids: string[] }[] = [];
	for (const h of post.headings) {
		if (h.level === 3 && out.length > 0) {
			out.at(-1)?.kids.push(h.label);
		} else {
			out.push({ label: h.label, kids: [] });
		}
	}
	return out;
}

/** Where a heading sits now, and the furthest the page can scroll. */
const geometry = (page: Page, id: string) =>
	page.evaluate((headingId) => {
		const el = document.querySelector(`#${headingId}`);
		const doc = document.documentElement;
		const top = el?.getBoundingClientRect().top ?? Number.NaN;
		return {
			top,
			y: window.scrollY,
			max: doc.scrollHeight - window.innerHeight,
			docTop: top + window.scrollY,
		};
	}, id);

/** A scroll counts as landed when the heading is clear of the top edge, or the page ran out. */
async function landed(page: Page, id: string): Promise<boolean> {
	const g = await geometry(page, id);
	return g.docTop - 112 <= g.max + 1 ? g.top >= 64 && g.top <= 160 : g.y >= g.max - 2;
}

async function settle(page: Page, id: string) {
	await expect.poll(() => landed(page, id), { timeout: 8000 }).toBe(true);
	// Smooth scrolling passes through the window on its way; make sure it stays there.
	await page.waitForTimeout(350);
	expect(await landed(page, id)).toBe(true);
}

const headingIds = (page: Page) =>
	page.locator(".prose h2, .prose h3").evaluateAll((hs) => hs.map((h) => h.id));

/** How far down the page is. */
const share = (page: Page) =>
	page.evaluate(() => scrollY / (document.documentElement.scrollHeight - innerHeight));

const scale = (page: Page) =>
	page.evaluate(() => {
		const bar = document.querySelector(".reading-progress");
		return bar ? new DOMMatrix(getComputedStyle(bar).transform).a : -1;
	});

/** Puts a picture into the article body, wherever a test wants one. */
async function plant(page: Page, where: "prose" | "figure" | "link" | "outside") {
	await page.evaluate((target) => {
		const svg = `data:image/svg+xml;utf8,${encodeURIComponent(
			'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140"><rect width="240" height="140" fill="#06c"/></svg>',
		)}`;
		const img = document.createElement("img");
		img.id = "probe";
		img.alt = "Probe diagram";
		img.src = svg;
		img.width = 240;
		img.height = 140;
		img.style.display = "block";
		const prose = document.querySelector(".prose");
		if (target === "prose" && prose) {
			prose.insertBefore(img, prose.firstChild);
		} else if (target === "figure" && prose) {
			const figure = document.createElement("figure");
			figure.className = "article-zoom";
			figure.appendChild(img);
			prose.parentElement?.insertBefore(figure, prose);
		} else if (target === "link" && prose) {
			const a = document.createElement("a");
			a.href = "#probe-target";
			a.appendChild(img);
			prose.insertBefore(a, prose.firstChild);
		} else {
			document
				.querySelector("main")
				?.insertBefore(img, document.querySelector("main")?.firstChild ?? null);
		}
	}, where);
	await page.locator("#probe").scrollIntoViewIfNeeded();
}

const layer = (page: Page) => page.locator(".zoom-layer");

test.describe("reading progress bar", () => {
	test("is empty at the top, partly full in the middle and full at the end", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await page.evaluate(() => {
			window.scrollTo({ top: 0, behavior: "instant" });
		});
		await expect.poll(() => scale(page)).toBeLessThan(0.02);
		await page.evaluate(() => {
			window.scrollTo({
				top: (document.documentElement.scrollHeight - window.innerHeight) / 2,
				behavior: "instant",
			});
		});
		await expect.poll(() => scale(page)).toBeGreaterThan(0.35);
		expect(await scale(page)).toBeLessThan(0.65);
		await page.evaluate(() => {
			window.scrollTo({ top: 1e6, behavior: "instant" });
		});
		await expect.poll(() => scale(page)).toBeGreaterThan(0.98);
	});

	test("stands still while nobody scrolls, whatever comes into the text, and never goes back", async ({
		page,
	}) => {
		await open(page, POSTS[0]?.path ?? "/");
		const seen = await page.evaluate(async () => {
			const bar = document.querySelector(".reading-progress") ?? document.body;
			const frames = async (count: number, by = 0) => {
				const widths: number[] = [];
				for (let i = 0; i < count; i++) {
					scrollBy({ top: by, behavior: "instant" });
					const { promise, resolve } = Promise.withResolvers();
					requestAnimationFrame(resolve);
					await promise;
					widths.push(new DOMMatrix(getComputedStyle(bar).transform).a);
				}
				return widths;
			};
			const before = await frames(40, 20);
			await frames(40);
			// A post of another site that is as tall as all the rest.
			const post = document.createElement("div");
			post.style.blockSize = `${String(document.documentElement.scrollHeight)}px`;
			document.querySelector(".prose")?.appendChild(post);
			const resting = await frames(40);
			// And one above them: some browsers move the page along with their lines.
			const above = document.createElement("div");
			document.querySelector("main")?.insertAdjacentElement("afterbegin", above);
			resting.push(...(await frames(5)));
			const from = scrollY;
			above.style.blockSize = "600px";
			resting.push(...(await frames(40)));
			const carried = scrollY - from;
			const after = await frames(40, 20);
			scrollTo({ top: 1e6, behavior: "instant" });
			return { before, resting, carried, after, end: await frames(60) };
		});
		expect(Math.max(...seen.before)).toBeGreaterThan(0.1);
		// Or the block above was no test of it.
		expect(seen.carried).toBe(600);
		expect(Math.max(...seen.resting) - Math.min(...seen.resting)).toBe(0);
		const all = [seen.before, seen.resting, seen.after, seen.end].flat();
		expect(all.every((width, i) => width >= (all[i - 1] ?? 0))).toBe(true);
		expect(seen.after.at(-1)).toBeGreaterThan(seen.after[0] ?? 1);
		expect(seen.end.at(-1)).toBe(1);
	});

	test("is where the reader is who comes back to a text", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await page.evaluate(() => {
			scrollTo({ top: document.documentElement.scrollHeight / 3, behavior: "instant" });
		});
		const before = await share(page);
		await expect.poll(() => scale(page)).toBeCloseTo(before, 2);
		// Not `click()`, which scrolls until the folded key can be seen.
		await page.locator("header a[href='/posts']").first().dispatchEvent("click");
		await expect(page.locator(".reading-progress")).toHaveCount(0);
		await page.goBack();
		await expect.poll(() => share(page)).toBeCloseTo(before, 2);
		await expect.poll(() => scale(page)).toBeCloseTo(before, 2);
	});
});

test.describe("table of contents", () => {
	test("is a tree: every h2 is a section and the h3s under it are its branches", async ({
		page,
	}) => {
		const withBranches = POSTS_WITH_TOC.find((p) => p.headings.some((h) => h.level === 3));
		expect(withBranches, "a demo post has h3s").toBeDefined();
		for (const post of POSTS_WITH_TOC) {
			await open(page, post.path);
			const sections = expectedSections(post);
			const actual = await toc(page)
				.locator(".branched-menu__section")
				.evaluateAll((els) =>
					els.map((el) => ({
						label:
							el.querySelector(".branched-menu__head")?.childNodes[0]?.textContent?.trim() ?? "",
						kids: [...el.querySelectorAll(".branched-menu__item")].map((k) => k.textContent.trim()),
					})),
				);
			expect(actual, post.slug).toEqual(sections);
			const ids = await headingIds(page);
			expect(ids.length, post.slug).toBe(post.headings.length);
			expect(new Set(ids).size, `${post.slug}: ids are unique`).toBe(ids.length);
			expect(ids.every(Boolean), `${post.slug}: every heading has an id`).toBe(true);
		}
	});

	for (const post of POSTS_WITH_TOC) {
		test(`${post.slug}: clicking each entry scrolls to its heading and keeps it current`, async ({
			page,
		}) => {
			test.setTimeout(90_000);
			const errors = watchErrors(page);
			await open(page, post.path);
			const ids = await headingIds(page);
			const historyBefore = await page.evaluate(() => history.length);
			const hasKids = new Set(
				expectedSections(post)
					.filter((s) => s.kids.length > 0)
					.map((s) => s.label),
			);

			for (const [i, heading] of post.headings.entries()) {
				const id = ids[i] ?? "";
				const button = toc(page).getByRole("button", { name: heading.label, exact: true });
				const isSection = heading.level === 2 && hasKids.has(heading.label);
				if (isSection && (await button.getAttribute("aria-expanded")) === "true") {
					// An open section's header folds it; the next click opens it and scrolls.
					await button.click();
				}
				await button.click();
				await settle(page, id);
				expect(await page.evaluate(() => location.hash), heading.label).toBe(`#${id}`);
				// Wait out the short pin after a click, then check the spy still agrees.
				await page.waitForTimeout(1100);
				if (isSection) {
					await expect(button, heading.label).toHaveAttribute("aria-expanded", "true");
				}
				await expect(button, heading.label).toHaveAttribute("aria-current", "true");
				await expect(toc(page).locator("[aria-current='true']"), heading.label).toHaveCount(1);
			}
			expect(await page.evaluate(() => history.length), "no history entries were added").toBe(
				historyBefore,
			);
			expect(errors).toEqual([]);
		});
	}

	test("scrolling the page moves the current entry, in every article", async ({ page }) => {
		test.setTimeout(150_000);
		for (const post of POSTS_WITH_TOC) {
			await open(page, post.path);
			const ids = await headingIds(page);
			const hasKids = new Set(
				expectedSections(post)
					.filter((s) => s.kids.length > 0)
					.map((s) => s.label),
			);
			let checked = 0;
			for (const [i, heading] of post.headings.entries()) {
				const id = ids[i] ?? "";
				const reachable = await page.evaluate((headingId) => {
					const el = document.querySelector(`#${headingId}`);
					const docTop = (el?.getBoundingClientRect().top ?? 0) + window.scrollY;
					const target = docTop - 100;
					window.scrollTo({ top: target, behavior: "instant" });
					return Math.abs(window.scrollY - target) < 1;
				}, id);
				if (!reachable) {
					continue; // the document is too short to bring this heading that far up
				}
				checked += 1;
				const label = `${post.slug} › ${heading.label}`;
				const button = toc(page).getByRole("button", { name: heading.label, exact: true });
				if (heading.level === 2 && hasKids.has(heading.label)) {
					await expect(button, label).toHaveAttribute("aria-expanded", "true");
					// The marker rides next to the active section header.
					await expect
						.poll(
							async () => {
								const m = await toc(page).locator(".branched-menu__marker").boundingBox();
								const b = await button.boundingBox();
								return Math.abs(
									(m?.y ?? 0) + (m?.height ?? 0) / 2 - ((b?.y ?? 0) + (b?.height ?? 0) / 2),
								);
							},
							{ message: `marker beside ${label}` },
						)
						.toBeLessThan(3);
				}
				await expect(button, label).toHaveAttribute("aria-current", "true");
				await expect(toc(page).locator("[aria-current='true']"), label).toHaveCount(1);
			}
			expect(checked, `${post.slug}: most headings can be scrolled to`).toBeGreaterThanOrEqual(
				Math.ceil(post.headings.length / 2),
			);
		}
	});

	test("clicking an open section's header folds it without scrolling; clicking again unfolds and scrolls", async ({
		page,
	}) => {
		const post = POSTS_WITH_TOC.find((p) => p.headings.some((h) => h.level === 3));
		if (!post) {
			throw new Error("no demo post has h3 branches");
		}
		await open(page, post.path);
		const section = expectedSections(post).find((s) => s.kids.length > 0);
		const head = toc(page).getByRole("button", { name: section?.label ?? "", exact: true });
		// A folded branch is aria-hidden, so look it up by CSS rather than by role.
		const kid = toc(page).locator(".branched-menu__item", { hasText: section?.kids[0] ?? "" });
		await expect(head).toHaveAttribute("aria-expanded", "true");
		await expect(kid).toHaveAttribute("tabindex", "0");
		// The outline starts below the title: bring it into view first, so the click itself must not.
		await head.scrollIntoViewIfNeeded();
		const before = await page.evaluate(() => window.scrollY);
		await head.click();
		await expect(head).toHaveAttribute("aria-expanded", "false");
		await expect(kid).toHaveAttribute("tabindex", "-1");
		expect(await page.evaluate(() => window.scrollY)).toBe(before);
		await head.click();
		await expect(head).toHaveAttribute("aria-expanded", "true");
		const heading = page.locator(".prose h2", { hasText: section?.label ?? "" }).first();
		await expect
			.poll(() => heading.evaluate((el) => Math.abs(el.getBoundingClientRect().top)))
			.toBeLessThan(120);
	});

	test("when the page cannot scroll far enough, the clicked entry still stays current", async ({
		page,
	}) => {
		const post = POSTS_WITH_TOC.find((p) => p.headings.length >= 4);
		await open(page, post?.path ?? "/");
		const last = post?.headings.at(-1);
		const button = toc(page).getByRole("button", { name: last?.label ?? "", exact: true });
		await button.click();
		await expect(button).toHaveAttribute("aria-current", "true");
	});
});

test.describe("code blocks", () => {
	test.beforeEach(async ({ context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	});

	test("every code block in the demo texts shows its language and copies exactly its source", async ({
		page,
	}) => {
		test.setTimeout(90_000);
		expect(CODE_PAGES.length).toBeGreaterThanOrEqual(5);
		for (const entry of CODE_PAGES) {
			await open(page, entry.path);
			const blocks = page.locator(".code-block");
			await expect(blocks, entry.path).toHaveCount(entry.codes.length);
			for (const [i, code] of entry.codes.entries()) {
				const block = blocks.nth(i);
				await block.scrollIntoViewIfNeeded();
				await block.hover();
				const copy = block.getByRole("button", { name: "Copy code to clipboard" });
				await expect(copy, entry.path).toBeVisible();
				await copy.click();
				await expect(copy, entry.path).toHaveText("Copied");
				const text = await page.evaluate(() => navigator.clipboard.readText());
				expect(text, `${entry.path} block ${i + 1}`).toBe(code.replace(/\n$/u, ""));
			}
		}
	});

	test("the button is hidden until the block is hovered or focused, then returns to Copy", async ({
		page,
	}) => {
		await open(page, PATH.article);
		const block = page.locator(".code-block").first();
		const copy = block.locator(".code-copy");
		await block.scrollIntoViewIfNeeded();
		await page.mouse.move(2, 2);
		await expect(copy).toHaveCSS("opacity", "0");
		await block.hover();
		await expect(copy).toHaveCSS("opacity", "1");
		await copy.click();
		await expect(copy).toHaveText("Copied");
		await expect(copy).toHaveAttribute("data-done", "");
		await expect(copy).toHaveText("Copy", { timeout: 4000 });
		await expect(copy).not.toHaveAttribute("data-done", /.*/u);
	});

	test("keyboard focus alone reveals the button, and Enter copies", async ({ page }) => {
		await open(page, PATH.article);
		const block = page.locator(".code-block").first();
		const copy = block.locator(".code-copy");
		await block.scrollIntoViewIfNeeded();
		await page.mouse.move(2, 2);
		await copy.focus();
		await expect(copy).toHaveCSS("opacity", "1");
		await page.keyboard.press("Enter");
		await expect(copy).toHaveText("Copied");
		expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("bun run deploy");
	});

	test("if the browser refuses clipboard access the button says what to do instead", async ({
		page,
	}) => {
		await open(page, PATH.article);
		await page.evaluate(() => {
			Object.defineProperty(navigator, "clipboard", {
				value: { writeText: () => Promise.reject(new Error("denied")) },
			});
		});
		const copy = page.locator(".code-copy").first();
		await copy.scrollIntoViewIfNeeded();
		await copy.focus();
		await copy.click();
		await expect(copy).toHaveText("Press ⌘C");
		await expect(copy).not.toHaveAttribute("data-done", /.*/u);
		await expect(copy).toHaveText("Copy", { timeout: 4000 });
	});

	test("a code block scrolls sideways on its own and can be reached with the keyboard", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 360, height: 740 });
		await open(page, PATH.article);
		const pre = page.locator(".code-block pre").first();
		await expect(pre).toHaveAttribute("tabindex", "0");
		const overflowX = await pre.evaluate((el) => getComputedStyle(el).overflowX);
		expect(["auto", "scroll"]).toContain(overflowX);
		const page_ = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
		);
		expect(page_).toBeLessThanOrEqual(1);
	});
});

test.describe("image zoom", () => {
	test("clicking an article image opens it full-size in a labelled dialog", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await plant(page, "prose");
		await expect(page.locator("#probe")).toHaveCSS("cursor", "zoom-in");
		await page.locator("#probe").click();
		await expect(layer(page)).toBeVisible();
		await expect(layer(page)).toHaveAttribute("role", "dialog");
		await expect(layer(page)).toHaveAttribute("aria-label", "Probe diagram");
		await expect(layer(page).locator("img")).toHaveAttribute("src", /svg\+xml/u);
		await expect(layer(page)).toHaveCSS("cursor", "zoom-out");
	});

	test("clicking the enlarged image closes it again, and it can be reopened", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await plant(page, "prose");
		for (let round = 0; round < 2; round++) {
			await page.locator("#probe").click();
			await expect(layer(page)).toHaveCount(1);
			await layer(page).click();
			await expect(layer(page)).toHaveCount(0);
		}
	});

	test("Escape closes the enlarged image", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await plant(page, "prose");
		await page.locator("#probe").click();
		await expect(layer(page)).toHaveCount(1);
		await page.keyboard.press("Escape");
		await expect(layer(page)).toHaveCount(0);
	});

	test("a featured-image figure is zoomable too", async ({ page }) => {
		await open(page, POSTS[0]?.path ?? "/");
		await plant(page, "figure");
		await page.locator("#probe").click();
		await expect(layer(page)).toHaveCount(1);
	});

	test("images that are links, or that sit outside the article body, are left alone", async ({
		page,
	}) => {
		await open(page, POSTS[0]?.path ?? "/");
		await plant(page, "link");
		await page.locator("#probe").click({ force: true });
		await expect(layer(page)).toHaveCount(0);
		await expect(page).toHaveURL(/#probe-target$/u);
		await page.locator("#probe").evaluate((el) => el.closest("a")?.remove());
		await plant(page, "outside");
		await page.locator("#probe").click();
		await expect(layer(page)).toHaveCount(0);
	});

	test("with reduced motion the image swaps instantly, without a view transition", async ({
		browser,
		baseURL,
	}) => {
		const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
		const page = await context.newPage();
		await open(page, POSTS[0]?.path ?? "/");
		await page.evaluate(() => {
			const w = globalThis as unknown as { __vt: number };
			w.__vt = 0;
			document.startViewTransition = (() => {
				w.__vt += 1;
				return { finished: Promise.resolve(), ready: Promise.resolve() };
			}) as unknown as typeof document.startViewTransition;
		});
		await plant(page, "prose");
		await page.locator("#probe").click();
		await expect(layer(page)).toHaveCount(1);
		await page.keyboard.press("Escape");
		await expect(layer(page)).toHaveCount(0);
		expect(await page.evaluate(() => (globalThis as unknown as { __vt: number }).__vt)).toBe(0);
		await context.close();
	});
});

test("every callout renders its icon, label and text under its own variant", async ({ page }) => {
	expect(CALLOUTS.length).toBeGreaterThanOrEqual(3);
	for (const callout of CALLOUTS) {
		await open(page, callout.path);
		const box = page.locator(`aside.callout--${callout.variant}`);
		await expect(box, callout.path).toHaveCount(1);
		await expect(box.locator(".callout-icon"), callout.path).toBeVisible();
		await expect(box.locator(".callout-icon"), callout.path).toHaveAttribute("aria-hidden", "true");
		await expect(box.locator(".callout-label"), callout.path).toHaveText(
			callout.title === undefined || callout.title === "" ? /\S/u : callout.title,
		);
		await expect(box.locator(".callout-body"), callout.path).toHaveText(callout.body);
	}
});

test.describe("words and formulas", () => {
	test("a marked passage has the site's colour, not the yellow of a browser", async ({ page }) => {
		await open(page, PATH.blocks);
		const mark = page.locator(".prose mark");
		await expect(mark).toHaveText("marked passage");
		await expect(mark).not.toHaveCSS("background-color", "rgb(255, 255, 0)");
		const around = await mark.evaluate((el) => getComputedStyle(el.parentElement ?? el).color);
		await expect(mark).toHaveCSS("color", around);
	});

	test("the number of a formula stands beside it, at the end of the line", async ({ page }) => {
		await open(page, PATH.blocks);
		const line = await page.locator(".prose div.math").boundingBox();
		const formula = await page.locator(".math-box").boundingBox();
		const number = await page.locator(".math-number").boundingBox();
		if (!line || !formula || !number) {
			throw new Error("The demo post has no formula with a number");
		}
		expect(number.x).toBeGreaterThanOrEqual(formula.x + formula.width);
		expect(number.x + number.width).toBeCloseTo(line.x + line.width, 0);
		const [low, high] = [number, formula].map(({ y, height }) => y + height / 2);
		expect(low).toBeCloseTo(high, 0);
	});
});

test.describe("moving between posts", () => {
	test("Next on every post leads to a page whose Previous leads straight back", async ({
		page,
	}) => {
		test.setTimeout(120_000);
		let followed = 0;
		for (const post of POSTS) {
			await open(page, post.path);
			const next = page.getByRole("navigation", { name: "More posts" }).getByRole("link", {
				name: /^Next/u,
			});
			if ((await next.count()) === 0) {
				continue;
			}
			const target = await next.getAttribute("href");
			expect(target, post.slug).toBeTruthy();
			await next.click();
			await expect(page, post.slug).toHaveURL((url) => url.href.endsWith(target ?? ""));
			const back = page.getByRole("navigation", { name: "More posts" }).getByRole("link", {
				name: /^Previous/u,
			});
			await expect(back, post.slug).toHaveAttribute("href", post.path);
			followed += 1;
		}
		expect(followed).toBe(POSTS.length - 1);
	});

	test("the series list marks the current part and jumps to another", async ({ page }) => {
		await open(page, PATH.articleFirst);
		const series = page.getByRole("navigation", { name: "Series navigation" });
		await expect(series.getByRole("listitem").first()).toBeHidden();
		await series.getByText(/^Part 1 of 3/u).click();
		await expect(series.locator("[aria-current='page']")).toContainText("Part 1");
		await series.getByRole("link", { name: /Part 3/u }).click();
		await expect(page).toHaveURL(/part-3$/u);
		await expect(series.getByText(/^Part 3 of 3/u)).toBeVisible();
		await expect(series.locator("[aria-current='page']")).toContainText("Part 3");
	});

	test("every post's first tag chip leads to a tag page that lists that post", async ({ page }) => {
		test.setTimeout(120_000);
		for (const post of POSTS.filter((p) => p.tags.length > 0)) {
			await open(page, post.path);
			const chip = page.locator(`article a[href="/tag/${post.tags[0]}"]`).first();
			await chip.click();
			await expect(page, post.slug).toHaveURL((url) => url.href.endsWith(`/tag/${post.tags[0]}`));
			await expect(page.locator(`main a[href="${post.path}"]`).first(), post.slug).toBeVisible();
		}
	});
});
