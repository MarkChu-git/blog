import { setTimeout as sleep } from "node:timers/promises";

import { expect, test, type Page } from "@playwright/test";

import { PATH } from "../support/picks";
import { watchErrors } from "./helpers";
import { open, POSTS, POSTS_WITH_TOC } from "./interact-support";

/** Marks this document, so that a test sees whether the browser has loaded another one since. */
const stay = (page: Page) =>
	page.evaluate(() => {
		document.documentElement.dataset.same = "";
		document.querySelector<HTMLElement>("[data-tray]")!.dataset.same = "";
	});
const hasStayed = (page: Page) =>
	page.evaluate(
		() =>
			"same" in document.documentElement.dataset &&
			"same" in (document.querySelector<HTMLElement>("[data-tray]")?.dataset ?? {}),
	);
const key = (page: Page, href: string) => page.locator(`[data-stop][href="${href}"]`);
const shown = (page: Page) => page.locator("main");

/** When what it fetches by itself is there: from then on a press asks for nothing. */
async function openReady(page: Page, path: string) {
	await open(page, path);
	await page.waitForLoadState("networkidle");
	await stay(page);
}

test.describe("from page to page without loading one", () => {
	test("the keys of the masthead change the page, its head and the key, and nothing else", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await openReady(page, "/");
		const asked: string[] = [];
		page.on("request", (request) => {
			if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
				asked.push(request.url());
			}
		});
		for (const [href, title] of [
			["/posts", "Writing"],
			["/notes", "Notes"],
			["/series", "Series"],
			["/posts", "Writing"],
		]) {
			await key(page, href).click();
			await expect(page).toHaveURL(href);
			await expect(page.locator("h1")).toHaveText(title);
			await expect(page).toHaveTitle(new RegExp(`^${title}`, "u"));
			await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
				"href",
				new RegExp(`${href}$`, "u"),
			);
			await expect(page.locator('meta[name="description"]')).toHaveCount(1);
			await expect(page.locator("[data-stop][aria-current]")).toHaveCount(1);
			await expect(key(page, href)).toHaveAttribute("aria-current", "page");
			await expect(page.locator("[data-other-language]")).toHaveAttribute("href", `/zh${href}`);
			// The raised key has arrived, and is where the server would have drawn it.
			await expect(page.locator("[data-tray]")).not.toHaveAttribute("data-slide");
			await expect(page.locator(`li:has([href="${href}"]) [data-mark]`)).toBeVisible();
		}
		expect(await hasStayed(page)).toBe(true);
		expect(asked, "documents the browser loaded").toEqual([]);
		expect(errors).toEqual([]);
	});

	test("a page that is there already is shown within three frames of the press", async ({
		page,
	}) => {
		await openReady(page, "/posts");
		await page.evaluate(() => {
			const before = document.title;
			document.addEventListener(
				"click",
				() => {
					let frames = 0;
					const count = () => {
						frames += 1;
						if (document.title === before) {
							requestAnimationFrame(count);
						} else {
							document.documentElement.dataset.frames = String(frames);
						}
					};
					requestAnimationFrame(count);
				},
				{ capture: true, once: true },
			);
		});
		await key(page, "/series").click();
		await expect(page.locator("html")).toHaveAttribute("data-frames", /^[123]$/u);
	});

	test("of keys pressed one after the other the last one counts", async ({ page }) => {
		await openReady(page, "/");
		await page.evaluate(() => {
			for (const href of ["/posts", "/notes", "/series", "/", "/notes"]) {
				document.querySelector<HTMLElement>(`[data-stop][href="${href}"]`)?.click();
			}
		});
		await expect(page).toHaveURL("/notes");
		await expect(page.locator("h1")).toHaveText("Notes");
		await expect(shown(page)).toHaveCount(1);
		await expect(page.locator("[data-stop][aria-current]")).toHaveAttribute("href", "/notes");
		expect(await hasStayed(page)).toBe(true);
	});

	test("a page on its way does not take the place of one asked for later", async ({ page }) => {
		const post = POSTS[0];
		await page.route(`**${post.path}`, async (route) => {
			await sleep(1500);
			await route.continue().catch(() => null);
		});
		await open(page, "/posts");
		await stay(page);
		await page.locator(`main a[href="${post.path}"]`).first().click();
		await key(page, "/notes").click();
		await expect(page.locator("h1")).toHaveText("Notes");
		await page.waitForTimeout(1800);
		await expect(page.locator("h1")).toHaveText("Notes");
		await expect(page).toHaveURL("/notes");
	});

	test("a page of the menu is still as it was left", async ({ page }) => {
		await openReady(page, "/");
		await shown(page).evaluate((main) => {
			main.dataset.same = "";
		});
		await key(page, "/posts").click();
		await expect(page.locator("h1")).toHaveText("Writing");
		await key(page, "/").click();
		await expect(shown(page)).toHaveAttribute("data-same", "");
		// The notes below were put off, and are there.
		await expect(shown(page)).toHaveAttribute("data-visited", "");
		await expect(page.locator("[data-focus] [data-thought]").first()).toBeVisible();
	});

	test("a page is at its place with its first picture: the top, or where it was left", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1000, height: 400 });
		await openReady(page, "/posts");
		await page.evaluate(() => {
			window.scrollTo({ top: 300, behavior: "instant" });
			const seen: string[] = [];
			Object.assign(globalThis, { seen });
			const look = () => {
				const now = `${document.querySelector("h1")?.textContent.trim()} ${Math.round(scrollY)}`;
				if (now !== seen.at(-1)) {
					seen.push(now);
				}
				requestAnimationFrame(look);
			};
			look();
		});
		const post = POSTS[0];
		await page
			.locator(`main a[href="${post.path}"]`)
			.first()
			.evaluate((link) => {
				(link as HTMLElement).click();
			});
		await expect(page.locator("h1")).toHaveText(post.title);
		await page.waitForTimeout(400);
		await page.goBack();
		await expect(page.locator("h1")).toHaveText("Writing");
		await page.waitForTimeout(400);
		await page.goForward();
		await expect(page.locator("h1")).toHaveText(post.title);
		await page.waitForTimeout(400);
		expect(await page.evaluate(() => (globalThis as unknown as { seen: string[] }).seen)).toEqual([
			"Writing 300",
			`${post.title} 0`,
			"Writing 300",
			`${post.title} 0`,
		]);
	});

	test("a long text is all there soon after, and at once for whoever scrolls", async ({ page }) => {
		await openReady(page, "/posts");
		const go = (path: string) =>
			page.evaluate((href) => {
				const link = document.createElement("a");
				link.href = href;
				document.querySelector("main")?.appendChild(link);
				link.click();
			}, path);
		await go(PATH.blocks);
		await expect(shown(page)).toHaveAttribute("data-visited", "");
		const hidden = await page
			.locator(".prose > *")
			.evaluateAll(
				(all) => all.filter((one) => getComputedStyle(one).contentVisibility !== "visible").length,
			);
		expect(hidden).toBe(0);
		// A heading is where it says, also with all that is above it put off.
		await go("/posts");
		await expect(page.locator("h1")).toHaveText("Writing");
		const id = await page.evaluate(async (path) => {
			const answer = await fetch(path);
			const doc = new DOMParser().parseFromString(await answer.text(), "text/html");
			return [...doc.querySelectorAll(".prose h2[id]")].at(-1)?.id ?? "";
		}, PATH.blocks);
		await go(`${PATH.blocks}#${encodeURIComponent(id)}`);
		await expect(page.locator(`[id="${id}"]`)).toBeInViewport();
	});

	test("the ring under the notes stays where it was turned to", async ({ page }) => {
		await openReady(page, "/");
		const ring = page.locator("[data-focus]");
		await ring.scrollIntoViewIfNeeded();
		const left = () => ring.evaluate((view) => Math.round(view.scrollLeft));
		// What turns it is fetched when it is near: the first key can be too early.
		await expect(async () => {
			await page.getByRole("slider").press("End");
			await expect.poll(left, { timeout: 2000 }).toBeGreaterThan(300);
		}).toPass();
		await page.waitForTimeout(900);
		const before = await left();
		await key(page, "/series").click();
		await expect(page.locator("h1")).toHaveText("Series");
		await page.goBack();
		await expect.poll(left).toBe(before);
	});

	test("an article works like one that was loaded: contents, copying, enlarging", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		const post = POSTS_WITH_TOC.find((one) => one.hasCode) ?? POSTS_WITH_TOC[0];
		await openReady(page, "/posts");
		await page.locator(`main a[href="${post.path}"]`).first().click();
		await expect(page.locator("h1")).toHaveText(post.title);
		expect(await hasStayed(page)).toBe(true);
		await expect(page.locator(".code-copy").first()).toBeAttached();
		if ((page.viewportSize()?.width ?? 0) >= 1100) {
			await page.locator(".branched-menu button:visible").last().click();
			await expect.poll(() => page.evaluate(() => location.hash)).not.toBe("");
		}
		expect(errors).toEqual([]);
	});

	test("the tray draws in again on the next page, to its key", async ({ page }) => {
		await openReady(page, "/series");
		await key(page, "/notes").click();
		await expect(page.locator("h1")).toHaveText("Notes");
		await page.mouse.move(5, 400);
		await page.mouse.wheel(0, 700);
		await expect(page.locator("[data-tray]")).toHaveAttribute("data-tucked", "");
		await expect(key(page, "/notes")).toBeVisible();
		await expect(key(page, "/series")).not.toBeInViewport({ ratio: 0.9 });
	});

	test("says to a screen reader where one is", async ({ page }) => {
		await openReady(page, "/");
		await key(page, "/notes").click();
		await expect(page.locator("[data-said]")).toHaveText(/^Notes/u);
	});
});

test.describe("what the browser loads itself", () => {
	test("the other language", async ({ page }) => {
		await openReady(page, "/posts");
		await page.locator("[data-other-language]").click();
		await expect(page).toHaveURL("/zh/posts");
		await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
		expect(await hasStayed(page)).toBe(false);
	});

	test("a page of a version of the site that came out since", async ({ page }) => {
		await page.route("**/series", async (route) => {
			const answer = await route.fetch();
			const html = await answer.text();
			await route.fulfill({
				response: answer,
				body: route.request().isNavigationRequest()
					? html
					: html.replaceAll(/\/_astro\/(Base[^"]*)\.js/gu, "/_astro/$1-new.js"),
			});
		});
		await openReady(page, "/posts");
		await key(page, "/series").click();
		await expect(page.locator("h1")).toHaveText("Series");
		expect(await hasStayed(page)).toBe(false);
	});

	test("everything, where there is no Navigation API", async ({ page }) => {
		await page.addInitScript(() => {
			Reflect.deleteProperty(globalThis, "navigation");
		});
		await openReady(page, "/posts");
		await key(page, "/series").click();
		await expect(page.locator("h1")).toHaveText("Series");
		expect(await hasStayed(page)).toBe(false);
	});

	test("nothing, without a connection, when the page is there already", async ({
		page,
		context,
	}) => {
		await openReady(page, "/posts");
		const again = page.waitForResponse("**/posts");
		await key(page, "/notes").click();
		await expect(page.locator("h1")).toHaveText("Notes");
		await again;
		await context.setOffline(true);
		await key(page, "/series").click();
		await expect(page.locator("h1")).toHaveText("Series");
		await page.goBack();
		await expect(page.locator("h1")).toHaveText("Notes");
		await page.goBack();
		await expect(page.locator("h1")).toHaveText("Writing");
		expect(await hasStayed(page)).toBe(true);
	});

	test("an address that is not there says so", async ({ page }) => {
		await openReady(page, PATH.article);
		await page.evaluate(() => {
			const link = document.createElement("a");
			link.href = "/posts/there-is-no-such-post";
			document.querySelector("main")?.appendChild(link);
			link.click();
		});
		await expect(page.locator("main")).toContainText("404");
	});
});
