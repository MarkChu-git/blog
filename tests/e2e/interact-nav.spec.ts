import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";
import { watchErrors } from "./helpers";
import { MENU, open, POSTS } from "./interact-support";

const primary = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const footer = (page: Page) => page.getByRole("contentinfo");

const raised = (page: Page) => page.locator("[data-mark]");
const middle = async (page: Page, name: string) => {
	const box = await page.locator("[data-stop]").filter({ hasText: name }).boundingBox();
	if (!box) {
		throw new Error(`no key ${name}`);
	}
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const markAt = async (page: Page) => {
	const box = await raised(page).boundingBox();
	return box ? box.x + box.width / 2 : Number.NaN;
};
/** Presses a key, once the tray is open and still. */
const press = async (page: Page, name: string) => {
	const at = await middle(page, name);
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	return at;
};

test.describe("masthead links", () => {
	test("the primary menu lists exactly the configured items, in order", async ({ page }) => {
		await open(page, "/");
		await expect(primary(page).getByRole("link")).toHaveText(MENU.map((m) => m.label));
		for (const item of MENU) {
			await expect(
				primary(page).getByRole("link", { name: item.label, exact: true }),
			).toHaveAttribute("href", item.url);
		}
	});

	for (const item of MENU) {
		test(`"${item.label}" goes to ${item.url} and is then the one current page link`, async ({
			page,
		}) => {
			const errors = watchErrors(page);
			await open(page, "/");
			await primary(page).getByRole("link", { name: item.label, exact: true }).click();
			await expect(page).toHaveURL((url) => url.href.endsWith(item.url));
			await expect(page.locator("h1")).toBeVisible();
			await expect(primary(page).locator("[aria-current='page']")).toHaveCount(1);
			await expect(primary(page).locator("[aria-current='page']")).toHaveText(item.label);
			expect(errors).toEqual([]);
		});
	}

	test("pages inside a section keep that section's link current", async ({ page }) => {
		for (const [path, current] of [
			[POSTS[0]?.path ?? "/posts", "Writing"],
			["/series/inkstone-from-scratch", "Series"],
		] as const) {
			await open(page, path);
			const marked = primary(page).locator("[aria-current='page']");
			await expect(marked, path).toHaveCount(1);
			await expect(marked, path).toHaveText(current);
		}
	});

	test("pages outside the menu (home, docs, archive, tags, 404) mark nothing as current", async ({
		page,
	}) => {
		for (const path of ["/", "/docs", "/archive", "/tag/webdev", "/this-does-not-exist"]) {
			await open(page, path);
			await expect(primary(page).locator("[aria-current]"), path).toHaveCount(0);
		}
	});

	test("the current link is visually distinct (a mark under it) and the others are not", async ({
		page,
	}) => {
		await open(page, "/notes");
		const item = (name: string) =>
			primary(page)
				.getByRole("listitem")
				.filter({ has: page.getByRole("link", { name, exact: true }) });
		const mark = item("Notes").locator("[aria-hidden]");
		await expect(mark).toHaveCount(1);
		const [markBox, linkBox] = [
			await mark.boundingBox(),
			await item("Notes").getByRole("link").boundingBox(),
		];
		expect(markBox?.height ?? 0).toBeGreaterThanOrEqual(2);
		expect(markBox?.width).toBeCloseTo(linkBox?.width ?? 0, 0);
		await expect(item("Writing").locator("[aria-hidden]")).toHaveCount(0);
	});

	test("the site name links home from deep inside the site, and is the name in every page title", async ({
		page,
	}) => {
		await open(page, POSTS[0]?.path ?? "/posts");
		const link = page.getByRole("banner").getByRole("link").first();
		const name = ((await link.textContent()) ?? "").trim();
		expect(name.length).toBeGreaterThan(0);
		expect(await page.title()).toContain(name);
		await link.click();
		await expect(page).toHaveURL(/\/$/u);
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("sliding the key you are on", () => {
	test("follows the pointer without steps, and opens the page it is let go on", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await open(page, "/series");
		const from = await press(page, "Series");
		const to = await middle(page, "Writing");
		for (const part of [0.2, 0.37, 0.55, 0.81]) {
			const x = from.x + (to.x - from.x) * part;
			await page.mouse.move(x, from.y + 4);
			await expect.poll(async () => Math.abs((await markAt(page)) - x)).toBeLessThan(1.5);
		}
		await page.mouse.move(to.x, to.y);
		await page.mouse.up();
		await expect(page).toHaveURL("/posts");
		await expect(primary(page).locator("[aria-current='page']")).toHaveText("Writing");
		expect(errors).toEqual([]);
	});

	test("a key that was slid before the code for it is there is taken up where it is", async ({
		page,
	}) => {
		const { promise: isSlid, resolve: slid } = Promise.withResolvers<null>();
		await page.route(/\/slide\.[^/]+\.js$/u, async (route) => {
			await isSlid;
			await route.continue();
		});
		await open(page, "/series");
		const from = await press(page, "Series");
		const to = await middle(page, "Notes");
		await page.mouse.move(to.x, from.y);
		slid(null);
		await expect(page.locator("[data-tray]")).toHaveAttribute("data-slide", "held");
		await expect.poll(async () => Math.abs((await markAt(page)) - to.x)).toBeLessThan(1.5);
		await page.mouse.up();
		await expect(page).toHaveURL("/notes");
	});

	test("a pointer that turns round at once does not send it past the last key", async ({
		page,
	}) => {
		await open(page, "/series");
		const tray = page.locator("[data-tray]");
		// Once before, so that the code for it is there.
		const from = await press(page, "Series");
		const to = await middle(page, "Writing");
		await page.mouse.move(to.x, from.y);
		await expect(tray).toHaveAttribute("data-slide", "held");
		await page.keyboard.press("Escape");
		await page.mouse.up();
		await expect(tray).not.toHaveAttribute("data-slide");
		await press(page, "Series");
		// All of it within the time the key needs to come to a pointer that has leapt.
		const { farthest, isHeld } = await page
			.locator("[data-stop]")
			.filter({ hasText: "Series" })
			.evaluate(
				async (link, [start, end, y]) => {
					const mark = document.querySelector("[data-mark]");
					const seen: number[] = [];
					let isHeldThroughout = true;
					for (const x of [end, start, start, start]) {
						link.dispatchEvent(
							new PointerEvent("pointermove", {
								bubbles: true,
								pointerId: 1,
								clientX: x,
								clientY: y,
							}),
						);
						isHeldThroughout &&= link.closest<HTMLElement>("[data-tray]")?.dataset.slide === "held";
						const { promise: isDrawn, resolve: drawn } = Promise.withResolvers<number>();
						requestAnimationFrame(drawn);
						// oxlint-disable-next-line no-await-in-loop -- one frame after the other
						await isDrawn;
						const { left = 0, width = 0 } = mark?.getBoundingClientRect() ?? {};
						seen.push(left + width / 2);
					}
					return { farthest: Math.max(...seen), isHeld: isHeldThroughout };
				},
				[from.x, to.x, from.y] as const,
			);
		expect(isHeld).toBe(true);
		expect(farthest).toBeLessThan(from.x + 1);
		await page.mouse.up();
	});

	test("goes back where it was: on its own key, far from the tray, and with Escape", async ({
		page,
	}) => {
		await open(page, "/series");
		const letGo = [
			async (y: number) => {
				const { x } = await middle(page, "Series");
				await page.mouse.move(x + 4, y);
				await page.mouse.up();
			},
			async (y: number) => {
				const { x } = await middle(page, "Writing");
				await page.mouse.move(x, y + 200);
				await page.mouse.up();
			},
			async () => {
				await page.keyboard.press("Escape");
				await page.mouse.up();
			},
		];
		for (const end of letGo) {
			const from = await press(page, "Series");
			const to = await middle(page, "Notes");
			await page.mouse.move(to.x, from.y);
			await expect(page.locator("[data-tray]")).toHaveAttribute("data-slide", "held");
			await end(from.y);
			await expect(page.locator("[data-tray]")).not.toHaveAttribute("data-slide");
			await expect.poll(async () => Math.abs((await markAt(page)) - from.x)).toBeLessThan(1);
			await expect(page).toHaveURL("/series");
		}
	});

	test("works from a page that is not in the menu, and there nothing stands up before", async ({
		page,
	}) => {
		await open(page, "/archive");
		await expect(raised(page)).toBeHidden();
		const from = await press(page, "Notes");
		const to = await middle(page, "Series");
		await page.mouse.move(to.x, from.y, { steps: 4 });
		await expect(raised(page)).toBeVisible();
		await page.mouse.up();
		await expect(page).toHaveURL("/series");
	});

	for (const [path, isLate] of [
		["/series", false],
		["/series", true],
		["/archive", true],
	] as const) {
		test(`a key pressed on ${path} stands up before its page is there${isLate ? ", also when the code for it is late" : ""}`, async ({
			page,
		}) => {
			const { promise: isPressed, resolve: pressed } = Promise.withResolvers<null>();
			await page.route(/\/slide\.[^/]+\.js$/u, async (route) => {
				await (isLate && isPressed);
				await route.continue();
			});
			await open(page, path);
			// As if the next page never came.
			await page.evaluate(() => {
				globalThis.addEventListener("click", (e) => {
					e.preventDefault();
				});
			});
			const at = await press(page, "Notes");
			await page.mouse.up();
			pressed(null);
			await expect(page.locator("[data-stop][data-near]")).toHaveText("Notes");
			await expect(raised(page)).toBeVisible();
			await expect.poll(async () => Math.abs((await markAt(page)) - at.x)).toBeLessThan(1.5);
		});
	}

	test("a click that was handed on by a page still changing raises its key too", async ({
		page,
	}) => {
		await open(page, "/series");
		await page.evaluate(() => {
			globalThis.addEventListener("click", (e) => {
				e.preventDefault();
			});
		});
		const at = await middle(page, "Notes");
		await page.mouse.move(at.x, at.y);
		// As motion.ts does it: nobody made this one.
		await page
			.locator("[data-stop]")
			.filter({ hasText: "Notes" })
			.dispatchEvent("click", { clientX: at.x, clientY: at.y });
		await expect(page.locator("[data-stop][data-near]")).toHaveText("Notes");
		await expect.poll(async () => Math.abs((await markAt(page)) - at.x)).toBeLessThan(1.5);
	});

	test("a key slid right after a press is the one that counts, also when the code is late", async ({
		page,
	}) => {
		const { promise: isSlid, resolve: slid } = Promise.withResolvers<null>();
		await page.route(/\/slide\.[^/]+\.js$/u, async (route) => {
			await isSlid;
			await route.continue();
		});
		await open(page, "/series");
		await page.evaluate(() => {
			globalThis.addEventListener("click", (e) => {
				e.preventDefault();
			});
		});
		await press(page, "Notes");
		await page.mouse.up();
		const from = await press(page, "Series");
		const to = await middle(page, "Writing");
		await page.mouse.move(to.x, from.y);
		slid(null);
		await expect(page.locator("[data-tray]")).toHaveAttribute("data-slide", "held");
		await expect(page.locator("[data-stop][data-near]")).toHaveText("Writing");
		await page.mouse.up();
	});

	test("a finger slides it to the cat, right under it, and the page stays where it is", async ({
		browser,
		baseURL,
	}) => {
		const context = await browser.newContext({
			baseURL,
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			isMobile: true,
		});
		const page = await context.newPage();
		await open(page, "/notes");
		// Up or down on the tray scrolled the page, and that drew the tray in and out under the finger.
		await expect(page.locator("[data-tray]")).toHaveCSS("touch-action", "pinch-zoom");
		const from = await middle(page, "Notes");
		const cat = await page.locator("[data-stop]").first().boundingBox();
		const cdp = await context.newCDPSession(page);
		const touch = async (type: "touchStart" | "touchMove" | "touchEnd", x?: number) => {
			await cdp.send("Input.dispatchTouchEvent", {
				type,
				touchPoints: x === undefined ? [] : [{ x, y: from.y }],
			});
		};
		await touch("touchStart", from.x);
		const to = (cat?.x ?? 0) + 16;
		for (const part of [0.25, 0.5, 0.75]) {
			const x = from.x + (to - from.x) * part;
			await touch("touchMove", x);
			if (part === 0.25) {
				// It comes to the finger first.
				await expect.poll(async () => Math.abs((await markAt(page)) - x)).toBeLessThan(1);
				await page.waitForTimeout(200);
				continue;
			}
			// From then on it is there in the next frame, and nothing is on its way after the finger.
			const { at, running } = await raised(page).evaluate(async (mark) => {
				const { promise: isDrawn, resolve: drawn } = Promise.withResolvers<number>();
				requestAnimationFrame(drawn);
				await isDrawn;
				const { left, width } = mark.getBoundingClientRect();
				return { at: left + width / 2, running: mark.getAnimations().length };
			});
			expect(Math.abs(at - x)).toBeLessThan(1);
			expect(running).toBe(0);
		}
		await touch("touchMove", to);
		await touch("touchEnd");
		await expect(page).toHaveURL("/");
		await context.close();
	});
});

test.describe("footer", () => {
	test("every kind of page ends with the same three footer links", async ({ page }) => {
		for (const path of ["/", "/posts", POSTS[0]?.path ?? "/posts", "/series", "/docs", PATH.page]) {
			await open(page, path);
			await expect(footer(page).getByRole("link"), path).toHaveText([
				"RSS",
				"Archive",
				/Written in Inkstone/u,
			]);
		}
	});

	test("RSS leads to the feed and Archive to a page listing every published post", async ({
		page,
	}) => {
		await open(page, "/");
		const [response] = await Promise.all([
			page.waitForResponse((r) => r.url().endsWith("/rss.xml")),
			footer(page).getByRole("link", { name: "RSS" }).click(),
		]);
		expect(response.status()).toBe(200);
		expect(response.headers()["content-type"]).toContain("xml");
		await open(page, "/");
		await footer(page).getByRole("link", { name: "Archive" }).click();
		await expect(page).toHaveURL(/\/archive$/u);
		for (const post of POSTS) {
			await expect(page.locator(`main a[href="${post.path}"]`)).toHaveCount(1);
		}
	});

	test("the credit link is external, opens a new tab and cannot reach back; the year is current", async ({
		page,
	}) => {
		await open(page, "/");
		const credit = footer(page).getByRole("link", { name: /Written in Inkstone/u });
		await expect(credit).toHaveAttribute("href", "https://inkstone.tuuhub.com");
		await expect(credit).toHaveAttribute("target", "_blank");
		await expect(credit).toHaveAttribute("rel", /noopener/u);
		await expect(footer(page)).toContainText(`© ${new Date().getFullYear()}`);
	});

	test("the footer sits at the bottom even on a page with almost no content", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 1400 });
		await open(page, "/this-does-not-exist");
		const bottom = await footer(page).evaluate((el) => el.getBoundingClientRect().bottom);
		expect(bottom).toBeGreaterThanOrEqual(1399);
	});
});

test.describe("pages that do not exist", () => {
	test("an unknown slug in any section ends on a real 404 page", async ({ page }) => {
		for (const path of [
			"/no-such-page",
			"/posts/no-such-post",
			"/docs/no-such-doc",
			"/tag/no-such-tag",
			"/category/no-such-category",
			"/series/no-such-series",
			"/pages/no-such-page",
			"/notes/no-such-note",
		]) {
			const res = await page.goto(path);
			expect(res?.status(), path).toBe(404);
			// The zero is a picture of the cat, so the name, not the text, reads 404.
			await expect(page.locator("h1"), path).toHaveAccessibleName("404");
			await expect(page.locator("main"), path).toContainText("doesn't exist");
			await expect(page, path).toHaveTitle(/not found/iu);
		}
	});

	test("a draft is not public", async ({ page }) => {
		const res = await page.goto(PATH.draft);
		expect(res?.status()).toBe(404);
		await expect(page.locator("main")).not.toContainText("Work in progress");
	});

	test("the 404 page keeps the masthead and footer, and offers two ways out", async ({ page }) => {
		await open(page, "/no-such-page");
		await expect(primary(page).getByRole("link")).toHaveCount(MENU.length);
		await expect(footer(page).getByRole("link")).toHaveCount(3);
		await primary(page).getByRole("link", { name: "Writing", exact: true }).click();
		await expect(page).toHaveURL(/\/posts$/u);
		await open(page, "/no-such-page");
		await page.getByRole("link", { name: "Go back home" }).click();
		await expect(page).toHaveURL(/\/$/u);
		await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("404");
	});

	test("Search from the 404 page still finds content", async ({ page }) => {
		await open(page, "/no-such-page");
		await page.getByRole("link", { name: "Search (⌘K)" }).click();
		await expect(page.getByRole("combobox", { name: "Search commands" })).toBeFocused();
		await page.keyboard.type("static");
		await page.getByRole("option", { name: /Case for Static/u }).click();
		await expect(page).toHaveURL(PATH.post);
	});
});

test.describe("on a 360px phone", () => {
	test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

	test("there is no hamburger: every menu link is visible straight away", async ({ page }) => {
		await open(page, "/");
		for (const item of MENU) {
			await expect(
				primary(page).getByRole("link", { name: item.label, exact: true }),
			).toBeVisible();
		}
		await expect(page.getByRole("banner").getByRole("button")).toHaveCount(1);
	});

	test("the whole masthead fits: inside the screen, no item overlapping another, under a fifth of the height", async ({
		page,
	}) => {
		await open(page, "/");
		const items = await page
			.getByRole("banner")
			.locator("a, button")
			.evaluateAll((els) =>
				els.map((el) => {
					const r = el.getBoundingClientRect();
					return {
						name: (el.getAttribute("aria-label") ?? el.textContent).trim(),
						x: r.left,
						y: r.top,
						w: r.width,
						h: r.height,
					};
				}),
			);
		expect(items.length).toBeGreaterThanOrEqual(MENU.length + 3);
		for (const [i, a] of items.entries()) {
			expect(a.x, a.name).toBeGreaterThanOrEqual(0);
			expect(a.x + a.w, a.name).toBeLessThanOrEqual(360);
			for (const b of items.slice(i + 1)) {
				const overlap =
					a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
				expect(overlap, `${a.name} overlaps ${b.name}`).toBe(false);
			}
		}
		const height = await page
			.getByRole("banner")
			.evaluate((el) => el.getBoundingClientRect().height);
		expect(height).toBeLessThan(740 / 5);
	});

	test("icon buttons are comfortably tappable (≥ 32px)", async ({ page }) => {
		await open(page, "/");
		for (const target of [
			page.getByRole("link", { name: "Search (⌘K)" }),
			page.getByRole("link", { name: "中文" }),
			page.getByRole("button", { name: /^Theme:/u }),
		]) {
			const box = await target.boundingBox();
			expect(box?.width ?? 0).toBeGreaterThanOrEqual(32);
			expect(box?.height ?? 0).toBeGreaterThanOrEqual(32);
		}
	});

	test("tapping each menu link navigates, and tapping the theme toggle switches the theme", async ({
		page,
	}) => {
		for (const item of MENU) {
			await open(page, "/");
			await primary(page).getByRole("link", { name: item.label, exact: true }).tap();
			await expect(page, item.label).toHaveURL((url) => url.href.endsWith(item.url));
		}
		await page.getByRole("button", { name: /^Theme:/u }).tap();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
	});
});
