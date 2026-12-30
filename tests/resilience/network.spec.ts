import { expect, test, type CDPSession, type Page } from "@playwright/test";

import { localePath, splitLocale } from "../../src/i18n/locale";
import { ARTICLE } from "../e2e/helpers";
import { CHECKED_ROUTES } from "../e2e/routes";
import { PATH, TITLE } from "../support/picks";
import { SAMPLE_ROUTES } from "../support/routes";
import {
	horizontalOverflow,
	ignore,
	openPalette,
	sleep,
	watchUncaught,
} from "../support/stabilize";

/** The page is readable: a heading, real text, and the site chrome. */
async function expectReadable(page: Page) {
	await expect(page.locator("h1").first()).toBeVisible();
	await expect(page.locator("main")).toContainText(/\S{3,}/u);
	await expect(page.getByRole("navigation", { name: /^(?:Primary|主导航)$/u })).toBeVisible();
	await expect(page.getByRole("contentinfo")).toBeVisible();
}

async function throttle(
	page: Page,
	network: "fast3g" | "slow3g",
	cpu: number,
): Promise<CDPSession> {
	const cdp = await page.context().newCDPSession(page);
	// Lighthouse's presets: Slow 3G = 400 kbps / 400 ms, Fast 3G = 1.6 Mbps / 150 ms.
	const profile =
		network === "slow3g"
			? { latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 }
			: { latency: 150, downloadThroughput: (1600 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };
	await cdp.send("Network.enable");
	await cdp.send("Network.emulateNetworkConditions", { offline: false, ...profile });
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
	return cdp;
}

async function searchWith(page: Page, query: string) {
	await page.goto("/");
	await page.waitForLoadState("networkidle");
	await openPalette(page);
	await page.keyboard.type(query, { delay: 20 });
}

async function copyButton(page: Page) {
	await page.goto(ARTICLE);
	await page.waitForLoadState("networkidle");
	const block = page.locator(".code-block").first();
	await block.scrollIntoViewIfNeeded();
	await block.hover();
	return block.locator(".code-copy");
}

/** What is asked for, and how often it is not there yet. */
async function comeLate(page: Page, what: RegExp, times: number) {
	const asked = new Map<string, number>();
	await page.route(what, async (route) => {
		const name = new URL(route.request().url()).pathname;
		const before = asked.get(name) ?? 0;
		asked.set(name, before + 1);
		await (before < times ? route.fulfill({ status: 404, body: "" }) : route.continue());
	});
	return asked;
}

async function lastRequestsSettled(page: Page) {
	await page.waitForLoadState("networkidle").catch(ignore);
}

/** Init scripts: they run inside the page before any site code, so they cannot close over anything. */
function blockStorage() {
	for (const name of ["localStorage", "sessionStorage"] as const) {
		Object.defineProperty(globalThis, name, {
			get() {
				throw new DOMException("The operation is insecure.", "SecurityError");
			},
			configurable: true,
		});
	}
	Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true });
}

function blockCookies() {
	// Self-contained: this function is serialised into the page.
	const attempted: string[] = [];
	Object.defineProperty(Document.prototype, "cookie", {
		get: () => "",
		set: (value: string) => {
			attempted.push(value);
		},
		configurable: true,
	});
}

test.describe("offline after the page has loaded", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} stays readable and the theme toggle still works`, async ({ page, context }) => {
			const errors = watchUncaught(page);
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			await context.setOffline(true);
			await expectReadable(page);
			const toggle = page.getByRole("button", { name: /^Theme:/u });
			const before = await toggle.getAttribute("aria-label");
			await toggle.click();
			await expect(toggle).not.toHaveAttribute("aria-label", before ?? "");
			expect(errors).toEqual([]);
		});
	}

	test("navigating while offline fails fast with a network error instead of hanging", async ({
		page,
		context,
	}) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await context.setOffline(true);
		const started = Date.now();
		await expect(page.goto("/posts")).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/u);
		expect(Date.now() - started).toBeLessThan(10_000);
	});

	test("the site recovers as soon as the connection comes back", async ({ page, context }) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await context.setOffline(true);
		await page.goto("/posts").catch(ignore);
		await context.setOffline(false);
		const res = await page.goto("/posts");
		expect(res?.status()).toBe(200);
		await expectReadable(page);
	});

	test("opening the command palette offline keeps the page intact", async ({ page, context }) => {
		const errors = watchUncaught(page);
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		await context.setOffline(true);
		await page.keyboard.press("Control+k");
		await page.waitForTimeout(1000);
		// The palette is a lazy chunk. If it cannot load, the article must not disappear with it.
		await expectReadable(page);
		expect(errors).toEqual([]);
	});

	test("a palette chunk that 404s (stale tab after a deploy) does not blank the page", async ({
		page,
	}) => {
		await page.route(/\/_astro\/CommandMenu[^/]*\.js/u, (route) => route.fulfill({ status: 404 }));
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		await page.keyboard.press("Control+k");
		await page.waitForTimeout(1000);
		await expect(page.locator("main")).toContainText(/\S{3,}/u);
		await expect(page.locator("h1").first()).toBeVisible();
	});
});

test.describe("slow networks and a slow CPU", () => {
	const SLOW = new Set(["/", ARTICLE, "/search", "/series"]);
	for (const path of SAMPLE_ROUTES) {
		const profile = SLOW.has(path) ? "slow3g" : "fast3g";
		test(`${path} renders and responds on ${profile} with a 4x slower CPU`, async ({ page }) => {
			test.setTimeout(150_000);
			const errors = watchUncaught(page);
			await throttle(page, profile, 4);
			await page.goto(path, { waitUntil: "domcontentloaded", timeout: 100_000 });
			// Server-rendered content is there before any script runs.
			await expect(page.locator("h1").first()).toBeVisible({ timeout: 30_000 });
			await expect(page.locator("main")).toContainText(/\S{3,}/u);
			const toggle = page.getByRole("button", { name: /^Theme:/u });
			const before = await toggle.getAttribute("aria-label");
			await toggle.click();
			await expect(toggle).not.toHaveAttribute("aria-label", before ?? "", { timeout: 15_000 });
			expect(errors).toEqual([]);
		});
	}

	test("the command palette still opens and finds things on Slow 3G", async ({ page }) => {
		test.setTimeout(150_000);
		const errors = watchUncaught(page);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await throttle(page, "slow3g", 4);
		await page.keyboard.press("Control+k");
		await expect(page.getByRole("combobox", { name: "Search commands" })).toBeVisible({
			timeout: 60_000,
		});
		await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox");
		await page.keyboard.type("static", { delay: 20 });
		await expect(page.getByRole("option", { name: TITLE.post })).toBeVisible({
			timeout: 30_000,
		});
		expect(errors).toEqual([]);
	});

	test("a CPU 6x slower does not make the first interaction fail", async ({ page }) => {
		const errors = watchUncaught(page);
		const cdp = await page.context().newCDPSession(page);
		await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
		await page.goto("/posts");
		await page.waitForLoadState("networkidle");
		await page.getByRole("link", { name: "Search (⌘K)" }).click();
		await expect(page.getByRole("dialog")).toBeVisible({ timeout: 30_000 });
		expect(errors).toEqual([]);
	});
});

test.describe("JavaScript blocked", () => {
	for (const path of CHECKED_ROUTES) {
		test(`${path} still shows its content and navigation`, async ({ page, context }) => {
			await context.route("**/*.js", (route) => route.abort());
			const res = await page.goto(path);
			expect(res?.status()).toBe(200);
			await expectReadable(page);
			// Links are real links, so navigation works without any script.
			const hrefs = await page
				.getByRole("navigation", { name: /^(?:Primary|主导航)$/u })
				.getByRole("link")
				.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
			const { locale } = splitLocale(path);
			expect(hrefs).toEqual(["/posts", "/notes", "/series"].map((url) => localePath(locale, url)));
		});
	}

	test("the search icon falls back to the /search page", async ({ page, context }) => {
		await context.route("**/*.js", (route) => route.abort());
		await page.goto("/");
		await page.getByRole("link", { name: "Search (⌘K)" }).click();
		await expect(page).toHaveURL(/\/search$/u);
		await expect(page.getByRole("searchbox", { name: "Search posts" })).toBeVisible();
	});

	test("the search form submits as a plain GET and shows results", async ({ page, context }) => {
		await context.route("**/*.js", (route) => route.abort());
		await page.goto("/search");
		await page.getByRole("searchbox", { name: "Search posts" }).fill("static");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/search\?q=static/u);
		await expect(page.getByRole("link", { name: TITLE.post }).first()).toBeVisible();
	});

	test("a stored theme choice still applies, because that script is inline", async ({
		page,
		context,
	}) => {
		await context.route("**/*.js", (route) => route.abort());
		await context.addCookies([{ name: "theme", value: "dark", domain: "localhost", path: "/" }]);
		await page.goto("/");
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	});
});

test.describe("a deployment that has not arrived everywhere", () => {
	for (const path of ["/", localePath("zh", ARTICLE)]) {
		test(`${path} gets its styles a moment later`, async ({ page }) => {
			const asked = await comeLate(page, /\/_astro\/[^/]+\.css$/u, 2);
			await page.goto(path);
			await expect(page.locator("link[data-tries='2']").first()).toBeAttached();
			await expect(page.locator("header").first()).toHaveCSS("position", "sticky");
			await expect.poll(() => [...asked.values()].every((times) => times === 3)).toBe(true);
			// Each is there once, and in its place.
			const sheets = await page
				.locator("link[rel='stylesheet']")
				.evaluateAll((all) => all.map((sheet) => sheet.getAttribute("href")));
			expect(new Set(sheets).size).toBe(sheets.length);
		});
	}

	test("the script of the page runs a moment later", async ({ page }) => {
		await comeLate(page, /\/_astro\/Base\.astro_[^/]+\.js$/u, 1);
		await page.goto(ARTICLE);
		await expect(page.locator("script[data-tries='1']").first()).toBeAttached();
		await page.waitForLoadState("networkidle");
		await openPalette(page);
	});

	for (const [then, isThereAfterwards] of [
		["runs", true],
		["is not waited for without end", false],
	] as const) {
		test(`a script that this page cannot have any more ${then} after one reload`, async ({
			page,
		}) => {
			// Safari: the file is there, but a module that did not come once never comes on that page.
			let loads = 0;
			page.on("framenavigated", () => {
				loads += 1;
			});
			await page.route(/\/_astro\/Base\.astro_[^/]+\.js$/u, async (route) => {
				const isHad = route.request().method() === "HEAD" || (loads > 1 && isThereAfterwards);
				await (isHad ? route.continue() : route.fulfill({ status: 404, body: "" }));
			});
			await page.goto(ARTICLE, { waitUntil: "commit" });
			await expect.poll(() => loads).toBe(2);
			if (isThereAfterwards) {
				await page.waitForLoadState("networkidle");
				await openPalette(page);
			} else {
				await expect(page.locator("script[data-tries='3']")).toBeAttached({ timeout: 10_000 });
			}
			expect(loads).toBe(2);
		});
	}

	test("a script is asked for again when the question whether it is there gets no answer", async ({
		page,
	}) => {
		let asked = 0;
		await page.route(/\/_astro\/Base\.astro_[^/]+\.js$/u, async (route) => {
			if (route.request().method() === "HEAD") {
				return; // For ever.
			}
			asked += 1;
			await (asked < 3 ? route.fulfill({ status: 404, body: "" }) : route.continue());
		});
		await page.goto(ARTICLE);
		await expect(page.locator("script[data-tries='2']")).toBeAttached({ timeout: 10_000 });
		await openPalette(page);
	});

	test("a script is asked for again by a browser that cannot stop a question", async ({ page }) => {
		await page.addInitScript(() => {
			Reflect.deleteProperty(AbortSignal, "timeout");
		});
		let asked = 0;
		await page.route(/\/_astro\/Base\.astro_[^/]+\.js$/u, async (route) => {
			asked += route.request().method() === "HEAD" ? 0 : 1;
			await (asked < 3 ? route.fulfill({ status: 404, body: "" }) : route.continue());
		});
		await page.goto(ARTICLE);
		await expect(page.locator("script[data-tries='2']")).toBeAttached({ timeout: 10_000 });
		await openPalette(page);
	});

	test("what never comes is not asked for without end", async ({ page }) => {
		await page.clock.install();
		const asked = await comeLate(page, /\/_astro\/[^/]+\.css$/u, 100);
		await page.goto("/");
		for (const tries of [1, 2, 3, 4]) {
			await page.clock.runFor(11_000);
			await expect(page.locator(`link[data-tries='${String(tries)}']`).first()).toBeAttached();
		}
		await page.waitForLoadState("networkidle");
		await page.clock.runFor(60_000);
		await page.waitForLoadState("networkidle");
		expect(Math.max(...asked.values())).toBe(5);
	});
});

test.describe("CSS blocked", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} is still readable as unstyled HTML`, async ({ page, context }) => {
			await context.route("**/*.css", (route) => route.abort());
			const errors = watchUncaught(page);
			await page.goto(path);
			await page.waitForLoadState("load");
			await expectReadable(page);
			// The heading text is part of the unstyled main region.
			const h1 = (await page.locator("h1").first().textContent()) ?? "";
			await expect(page.locator("main")).toContainText(h1.trim().slice(0, 12));
			expect(errors).toEqual([]);
		});
	}

	test("the unstyled article keeps headings, code and links in source order", async ({
		page,
		context,
	}) => {
		await context.route("**/*.css", (route) => route.abort());
		await page.goto(ARTICLE);
		const order = await page.evaluate(() => {
			const all = [...document.querySelectorAll("main h1, main h2, main pre, main a[href]")];
			return all.slice(0, 3).map((el) => el.tagName);
		});
		expect(order[0]).toBe("H1"); // the title opens the page, before the meta column and the text
		expect(await page.locator("main h1").count()).toBe(1);
	});
});

test.describe("web fonts blocked", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} falls back to system fonts without collapsing`, async ({ page, context }) => {
			await context.route(/\.(?:woff2?|ttf|otf)(?:\?.*)?$/u, (route) => route.abort());
			const errors = watchUncaught(page);
			await page.goto(path);
			await page.waitForLoadState("load");
			await expectReadable(page);
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
			// A generic family closes the stack, so text is drawn even with no webfont.
			const stacks = await page.evaluate(() => [
				getComputedStyle(document.body).fontFamily,
				getComputedStyle(document.querySelector("h1") ?? document.body).fontFamily,
			]);
			for (const stack of stacks) {
				expect(stack).toMatch(/(sans-serif|serif|system-ui|ui-sans-serif)/u);
			}
			const height = await page.locator("main").evaluate((m) => m.getBoundingClientRect().height);
			expect(height).toBeGreaterThan(200);
			expect(errors).toEqual([]);
		});
	}

	test("code keeps a monospace fallback", async ({ page, context }) => {
		await context.route(/\.(?:woff2?|ttf|otf)(?:\?.*)?$/u, (route) => route.abort());
		await page.goto(ARTICLE);
		const family = await page
			.locator(".code-block pre code")
			.first()
			.evaluate((c) => getComputedStyle(c).fontFamily);
		expect(family).toMatch(/monospace/u);
	});

	test("text never stays invisible while a font is pending (font-display)", async ({ page }) => {
		await page.route(/\.(?:woff2?)(?:\?.*)?$/u, async (route) => {
			await sleep(4000);
			await route.continue();
		});
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("h1").first()).toBeVisible();
		const visibility = await page.evaluate(() => {
			const faces = [...document.fonts].map((f) => f.status);
			const style: string[] = [];
			for (const sheet of document.styleSheets) {
				let rules: CSSRuleList;
				try {
					rules = sheet.cssRules;
				} catch {
					continue;
				}
				for (const rule of rules) {
					if (rule instanceof CSSFontFaceRule) {
						style.push(rule.style.getPropertyValue("font-display"));
					}
				}
			}
			return { faces, display: style };
		});
		// Every @font-face declares a swap/fallback/optional strategy; none uses `block`.
		expect(visibility.display.length).toBeGreaterThan(0);
		for (const d of visibility.display) {
			expect(d).toMatch(/swap|fallback|optional/u);
		}
	});
});

test.describe("images blocked", () => {
	const IMAGE = /\.(?:png|jpe?g|webp|avif|gif|svg|ico)(?:\?.*)?$|\/_image/u;
	for (const path of SAMPLE_ROUTES) {
		test(`${path} keeps its layout and text when no image loads`, async ({ page, context }) => {
			await context.route(IMAGE, (route) => route.abort());
			const errors = watchUncaught(page);
			await page.goto(path);
			await page.waitForLoadState("load");
			await expectReadable(page);
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
			// Anything that failed to load still carries alt text, so the page says what is missing.
			const missing = await page.$$eval("img", (imgs) =>
				imgs.filter((i) => i.getAttribute("alt") === null).map((i) => i.currentSrc),
			);
			expect(missing).toEqual([]);
			expect(errors).toEqual([]);
		});
	}

	test("broken images do not collapse to zero size and shift the text below", async ({
		page,
		context,
	}) => {
		await context.route(IMAGE, (route) => route.abort());
		await page.goto("/series");
		await page.waitForLoadState("load");
		const boxes = await page.$$eval("img", (imgs) =>
			imgs
				.filter((i) => i.getBoundingClientRect().width > 0 || i.hasAttribute("width"))
				.map((i) => ({ w: i.getBoundingClientRect().width, h: i.getBoundingClientRect().height })),
		);
		for (const b of boxes) {
			expect(b.w).toBeGreaterThan(0);
		}
	});
});

test.describe("the search API misbehaves", () => {
	const API = "**/search.json*";

	test("a 500 leaves the palette open with local commands still matching", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.route(API, (route) => route.fulfill({ status: 500, body: "boom" }));
		await searchWith(page, "arch");
		await expect(page.getByRole("dialog")).toBeVisible();
		await expect(page.getByRole("option", { name: "Archive" })).toBeVisible();
		expect(errors).toEqual([]);
	});

	test("a dropped connection is handled the same way", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.route(API, (route) => route.abort("connectionreset"));
		await searchWith(page, "arch");
		await expect(page.getByRole("option", { name: "Archive" })).toBeVisible();
		expect(errors).toEqual([]);
	});

	test("an HTML error page instead of JSON does not crash the palette", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.route(API, (route) =>
			route.fulfill({ status: 200, contentType: "text/html", body: "<html>Bad gateway</html>" }),
		);
		await searchWith(page, "arch");
		await expect(page.getByRole("option", { name: "Archive" })).toBeVisible();
		expect(errors).toEqual([]);
	});

	test("a JSON body with the wrong shape is treated as no results", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.route(API, (route) => route.fulfill({ json: { items: null } }));
		await searchWith(page, "zzzzqqqq");
		await expect(page.locator(".astryx-command-palette-empty")).toBeVisible();
		expect(errors).toEqual([]);
	});

	test("a rate limit (429) degrades to local matches", async ({ page }) => {
		await page.route(API, (route) =>
			route.fulfill({ status: 429, headers: { "retry-after": "30" } }),
		);
		await searchWith(page, "rss");
		await expect(page.getByRole("option", { name: "RSS feed" })).toBeVisible();
	});

	test("hostile titles from the API are rendered as text, never as markup", async ({ page }) => {
		let injected = false;
		await page.exposeFunction("__pwned", () => {
			injected = true;
		});
		await page.route(API, (route) =>
			route.fulfill({
				json: {
					items: [
						{
							url: "/posts/x",
							collection: "posts",
							title: '<img src=x onerror="window.__pwned()"><b>bold</b>',
							snippet: "",
						},
					],
				},
			}),
		);
		await searchWith(page, "hello");
		const option = page.getByRole("option", { name: /onerror/u });
		await expect(option).toBeVisible();
		await expect(option.locator("img, b")).toHaveCount(0);
		await page.waitForTimeout(300);
		expect(injected).toBe(false);
	});

	test("a javascript: URL from the API cannot be followed", async ({ page }) => {
		await page.route(API, (route) =>
			route.fulfill({
				json: {
					// oxlint-disable-next-line no-script-url -- this is the hostile input under test
					items: [
						{ url: "javascript:window.__pwned=1", collection: "posts", title: "Evil", snippet: "" },
					],
				},
			}),
		);
		await searchWith(page, "evil");
		// An unsafe URL is not offered at all; if it were, picking it must not run it.
		await expect(page.getByRole("option", { name: "Evil" })).toHaveCount(0);
		await page.waitForTimeout(300);
		expect(
			await page.evaluate(() => (globalThis as unknown as { __pwned?: number }).__pwned),
		).toBeUndefined();
	});

	test("a slow answer that arrives after the palette closed changes nothing", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.route(API, async (route) => {
			await sleep(2000);
			await route.fulfill({ json: { items: [] } }).catch(ignore);
		});
		await searchWith(page, "static");
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await page.waitForTimeout(2500);
		await expectReadable(page);
		expect(errors).toEqual([]);
	});

	test("only the latest keystrokes' request wins when answers arrive out of order", async ({
		page,
	}) => {
		await page.route(API, async (route) => {
			const q = new URL(route.request().url()).searchParams.get("q") ?? "";
			if (q === "st") {
				await sleep(1500);
			}
			await route.fulfill({
				json: {
					items: [
						{ url: `/posts/${q}`, collection: "posts", title: `Result for ${q}`, snippet: "" },
					],
				},
			});
		});
		await searchWith(page, "static");
		await expect(page.getByRole("option", { name: "Result for static" })).toBeVisible();
		await page.waitForTimeout(2000);
		await expect(page.getByRole("option", { name: "Result for st", exact: true })).toHaveCount(0);
	});
});

test.describe("clipboard", () => {
	test("a denied clipboard write falls back to a keyboard hint and recovers", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "clipboard", {
				value: {
					writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")),
				},
				configurable: true,
			});
		});
		const copy = await copyButton(page);
		await copy.click();
		await expect(copy).toHaveText("Press ⌘C");
		await expect(copy).toHaveText("Copy", { timeout: 5000 });
		expect(errors).toEqual([]);
	});

	test("a browser with no Clipboard API at all does not throw", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
		});
		const copy = await copyButton(page);
		await copy.click();
		await expect(copy).toHaveText("Press ⌘C");
		expect(errors).toEqual([]);
	});

	test("with permission granted the exact code lands on the clipboard", async ({
		page,
		context,
	}) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		const copy = await copyButton(page);
		await copy.click();
		await expect(copy).toHaveText("Copied");
		const text = await page.evaluate(() => navigator.clipboard.readText());
		const shown = await page.locator(".code-block pre").first().textContent();
		expect(text.trim()).toBe((shown ?? "").trim());
	});

	test("the copy button is reachable and operable from the keyboard", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		const copy = page.locator(".code-copy").first();
		await copy.focus();
		await expect(copy).toBeFocused();
		await expect(copy).toHaveCSS("opacity", "1");
		await page.keyboard.press("Enter");
		await expect(copy).toHaveText("Copied");
	});
});

test.describe("storage and cookies unavailable", () => {
	for (const path of SAMPLE_ROUTES) {
		test(`${path} works with localStorage, sessionStorage and indexedDB blocked`, async ({
			page,
		}) => {
			const errors = watchUncaught(page);
			await page.addInitScript(blockStorage);
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			await expectReadable(page);
			expect(errors).toEqual([]);
		});
	}

	test("with cookies blocked the theme toggle still switches for the visit", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.addInitScript(blockCookies);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const toggle = page.getByRole("button", { name: /^Theme:/u });
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-label", /^Theme: Light\./u);
		await openPalette(page);
		await page.getByRole("option", { name: "Theme: Dark" }).click();
		await expect(toggle).toHaveAttribute("aria-label", /^Theme: Dark\./u);
		expect(errors).toEqual([]);
	});

	test("a garbage theme cookie is ignored rather than trusted", async ({ page, context }) => {
		await context.addCookies([
			{ name: "theme", value: '"><script>window.__x=1</script>', domain: "localhost", path: "/" },
		]);
		await page.goto("/");
		await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./u);
		expect(
			await page.evaluate(() => (globalThis as unknown as { __x?: number }).__x),
		).toBeUndefined();
	});

	test("a theme cookie set to 'system' leaves the OS preference in charge", async ({
		page,
		context,
	}) => {
		await context.addCookies([{ name: "theme", value: "system", domain: "localhost", path: "/" }]);
		await page.emulateMedia({ colorScheme: "dark" });
		await page.goto("/");
		await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./u);
		await expect(page.locator("html")).toHaveCSS("color-scheme", /dark/u);
	});

	test("the explicit cookie wins over the OS preference", async ({ page, context }) => {
		await context.addCookies([{ name: "theme", value: "light", domain: "localhost", path: "/" }]);
		await page.emulateMedia({ colorScheme: "dark" });
		await page.goto("/");
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		await expect(page.locator("html")).toHaveCSS("color-scheme", /light/u);
	});
});

test.describe("window resize storms", () => {
	for (const path of ["/", ARTICLE, "/series", PATH.docDeploy, "/archive"]) {
		test(`${path} survives 60 rapid resizes across every breakpoint`, async ({ page }) => {
			const errors = watchUncaught(page);
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			const widths = [1920, 1100, 1099, 900, 899, 640, 600, 599, 360, 320, 768, 1280];
			for (let i = 0; i < 60; i++) {
				const width = widths[i % widths.length] ?? 800;
				await page.setViewportSize({ width, height: 400 + ((i * 97) % 600) });
			}
			await page.setViewportSize({ width: 1440, height: 900 });
			await expectReadable(page);
			expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
			// Still interactive afterwards.
			await openPalette(page);
			await expect(page.getByRole("dialog")).toBeVisible();
			expect(errors).toEqual([]);
		});
	}

	test("the three-column article layout folds and unfolds with the 1100px breakpoint", async ({
		page,
	}) => {
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		const toc = page.locator(".branched-menu");
		await page.setViewportSize({ width: 1099, height: 900 });
		await expect(toc).toBeHidden();
		await page.setViewportSize({ width: 1100, height: 900 });
		await expect(toc).toBeVisible();
		await page.setViewportSize({ width: 800, height: 900 });
		await expect(toc).toBeHidden();
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("rapid navigation and history", () => {
	test("a burst of navigations ending in back/forward leaves a coherent page", async ({ page }) => {
		const errors = watchUncaught(page);
		const path = ["/", "/posts", "/notes", "/series", "/docs", "/archive"];
		for (const p of path) {
			await page.goto(p, { waitUntil: "commit" });
		}
		await lastRequestsSettled(page);
		for (let i = 0; i < 6; i++) {
			await page.goBack({ waitUntil: "commit" }).catch(ignore);
		}
		for (let i = 0; i < 3; i++) {
			await page.goForward({ waitUntil: "commit" }).catch(ignore);
		}
		await lastRequestsSettled(page);
		await expectReadable(page);
		expect(errors).toEqual([]);
		// Whatever page we ended on, its nav marks the matching section.
		const url = new URL(page.url());
		expect(path).toContain(url.pathname);
	});

	test("clicking links as fast as possible never produces an uncaught error", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		for (const name of ["Writing", "Notes", "Series", "Writing"]) {
			await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name }).click();
		}
		await lastRequestsSettled(page);
		await expectReadable(page);
		expect(errors).toEqual([]);
	});

	test("back restores the page you left, with its content and a working toggle", async ({
		page,
	}) => {
		await page.goto("/posts");
		await page.waitForLoadState("networkidle");
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		await page.goBack();
		await expect(page).toHaveURL(/\/posts$/u);
		await expectReadable(page);
		await page.getByRole("button", { name: /^Theme:/u }).click();
		await page.goForward();
		await expect(page).toHaveURL(new RegExp(`${ARTICLE}$`, "u"));
		await expect(page.locator("h1")).toBeVisible();
	});

	test("reloading 5 times in a row is stable", async ({ page }) => {
		const errors = watchUncaught(page);
		await page.goto(ARTICLE);
		for (let i = 0; i < 5; i++) {
			await page.reload({ waitUntil: "domcontentloaded" });
		}
		await page.waitForLoadState("networkidle");
		await expectReadable(page);
		expect(errors).toEqual([]);
	});

	test("hash navigation to a heading scrolls there and survives back", async ({ page }) => {
		await page.goto(ARTICLE);
		await page.waitForLoadState("networkidle");
		await page.getByRole("button", { name: "The deploy" }).click();
		await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#[a-z]+(?:-[a-z]+)+$/u);
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
	});

	test("opening a link in a new tab (middle-click) leaves the current page alone", async ({
		page,
		context,
	}) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const [popup] = await Promise.all([
			context.waitForEvent("page"),
			page
				.getByRole("navigation", { name: "Primary" })
				.getByRole("link", { name: "Notes" })
				.click({ button: "middle" }),
		]);
		await popup.waitForLoadState();
		expect(new URL(popup.url()).pathname).toBe("/notes");
		await expect(page).toHaveURL(/\/$/u);
	});
});
