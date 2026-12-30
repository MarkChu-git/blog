import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { watchErrors } from "./helpers";
import { luminance, MENU, open, POSTS } from "./interact-support";

type Mode = "light" | "dark" | "system";

const NEXT: Record<Mode, Mode> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<Mode, string> = { system: "Auto", light: "Light", dark: "Dark" };

const toggle = (page: Page) => page.getByRole("button", { name: /^Theme:/u });
const html = (page: Page) => page.locator("html");

async function setCookie(context: BrowserContext, baseURL: string | undefined, value: string) {
	await context.addCookies([{ name: "theme", value, url: baseURL ?? "http://localhost:4321" }]);
}

const themeCookie = async (context: BrowserContext) => {
	const cookies = await context.cookies();
	return cookies.find((c) => c.name === "theme");
};
const cookieValue = async (context: BrowserContext) => {
	const cookie = await themeCookie(context);
	return cookie?.value;
};

const background = (page: Page) =>
	page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function expectMode(page: Page, context: BrowserContext, mode: Mode) {
	await (mode === "system"
		? expect(html(page)).not.toHaveAttribute("data-theme", /.*/u)
		: expect(html(page)).toHaveAttribute("data-theme", mode));
	await expect(toggle(page)).toHaveAttribute(
		"aria-label",
		`Theme: ${LABEL[mode]}. Switch to ${LABEL[NEXT[mode]]}.`,
	);
	await expect.poll(() => cookieValue(context)).toBe(mode);
}

test.describe("theme toggle: one click moves one step along system → light → dark → system", () => {
	test("a fresh visitor is in Auto with no explicit theme and no cookie", async ({
		page,
		context,
	}) => {
		await open(page, "/");
		await expect(html(page)).not.toHaveAttribute("data-theme", /.*/u);
		await expect(toggle(page)).toHaveAttribute("aria-label", "Theme: Auto. Switch to Light.");
		expect(await cookieValue(context)).toBeUndefined();
	});

	for (const start of ["system", "light", "dark"] as const) {
		test(`one click from ${start} lands on ${NEXT[start]}`, async ({ page, context, baseURL }) => {
			await setCookie(context, baseURL, start);
			await open(page, "/");
			await toggle(page).click();
			await expectMode(page, context, NEXT[start]);
		});
	}

	test("three clicks return to where they started, writing a cookie at every step", async ({
		page,
		context,
	}) => {
		await open(page, "/");
		const seen: (string | undefined)[] = [];
		for (const expected of ["light", "dark", "system"] as const) {
			await toggle(page).click();
			await expectMode(page, context, expected);
			seen.push(await cookieValue(context));
		}
		expect(seen).toEqual(["light", "dark", "system"]);
		await expect(toggle(page)).toHaveAttribute("aria-label", "Theme: Auto. Switch to Light.");
	});

	test("the icon changes with every mode and comes back to the first one", async ({ page }) => {
		await open(page, "/");
		const icon = () => toggle(page).locator("svg:visible").innerHTML();
		const icons: string[] = [await icon()];
		for (let i = 0; i < 2; i++) {
			const before = icons.at(-1);
			await toggle(page).click();
			await expect.poll(icon).not.toBe(before);
			icons.push(await icon());
		}
		expect(new Set(icons).size).toBe(3);
		await toggle(page).click();
		await expect.poll(icon).toBe(icons[0]);
	});

	test("Enter and Space on the focused toggle both cycle the theme, and the tooltip names the mode", async ({
		page,
		context,
	}) => {
		await open(page, "/");
		await expect(toggle(page)).toHaveAttribute("title", "Theme: Auto");
		await toggle(page).focus();
		await page.keyboard.press("Enter");
		await expectMode(page, context, "light");
		await expect(toggle(page)).toHaveAttribute("title", "Theme: Light");
		await page.keyboard.press("Space");
		await expectMode(page, context, "dark");
		await expect(toggle(page)).toHaveAttribute("title", "Theme: Dark");
	});
});

/** Opens the dialog with its key, waits for it and closes it again. */
async function openAndClose(page: Page, key: string, name: string) {
	await page.keyboard.press(key);
	const dialog = page.getByRole("dialog", { name });
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
}
const openAndCloseSheet = (page: Page) => openAndClose(page, "?", "Keyboard shortcuts");

/** The page follows every step of one round, in its colours as well as in the attribute. */
async function expectFullRound(page: Page, context: BrowserContext, start: Mode) {
	let mode = start;
	for (let i = 0; i < 3; i++) {
		mode = NEXT[mode];
		await toggle(page).click();
		await expectMode(page, context, mode);
		// The system is light here, so only Dark is dark.
		await expect
			.poll(async () => luminance(await background(page)) < 0.05, { message: mode })
			.toBe(mode === "dark");
		// Nothing puts the old one back afterwards.
		await expect(html(page)).not.toHaveAttribute("data-theme-vt", /.*/u);
		await expectMode(page, context, mode);
	}
}

/**
 * The list of shortcuts and the palette stay in the page once they have been opened, each with a
 * theme provider of its own that also writes `data-theme` on `<html>`.
 */
test.describe("the theme button after an overlay has been opened and closed", () => {
	for (const start of [undefined, "system", "light", "dark"] as const) {
		test(`the list of shortcuts, starting from ${start ?? "no choice"}`, async ({
			page,
			context,
			baseURL,
		}) => {
			await page.emulateMedia({ colorScheme: "light" });
			if (start) {
				await setCookie(context, baseURL, start);
			}
			await open(page, "/");
			await openAndCloseSheet(page);
			await expectFullRound(page, context, start ?? "system");
		});
	}

	test("the list of shortcuts and the palette, both", async ({ page, context }) => {
		await page.emulateMedia({ colorScheme: "light" });
		await open(page, "/");
		await openAndCloseSheet(page);
		await openAndClose(page, "Control+k", "Search and commands");
		await expectFullRound(page, context, "system");
	});
});

test.describe("theme persistence", () => {
	test("every mode survives a reload", async ({ page, context, baseURL }) => {
		for (const mode of ["light", "dark", "system"] as const) {
			await setCookie(context, baseURL, mode);
			await open(page, "/posts");
			await page.reload();
			await expect(page.locator("h1")).toBeVisible();
			await expectMode(page, context, mode);
		}
	});

	for (const item of MENU) {
		test(`dark chosen on the home page is still dark after following "${item.label}"`, async ({
			page,
			context,
		}) => {
			await open(page, "/");
			await toggle(page).click();
			await toggle(page).click();
			await expectMode(page, context, "dark");
			await page
				.getByRole("navigation", { name: "Primary" })
				.getByRole("link", { name: item.label, exact: true })
				.click();
			await expect(page).toHaveURL((url) => url.href.endsWith(item.url));
			await expect(page.locator("h1")).toBeVisible();
			await expectMode(page, context, "dark");
			expect(luminance(await background(page))).toBeLessThan(0.05);
		});
	}

	test("the cookie is site-wide, lax, and lives about a year", async ({ page, context }) => {
		await open(page, "/");
		await toggle(page).click();
		await expect.poll(() => cookieValue(context)).toBe("light");
		const cookie = await themeCookie(context);
		expect(cookie?.path).toBe("/");
		expect(cookie?.sameSite).toBe("Lax");
		const days = ((cookie?.expires ?? 0) - Date.now() / 1000) / 86_400;
		expect(days).toBeGreaterThan(360);
		expect(days).toBeLessThanOrEqual(366);
	});

	test("an unrecognised cookie value is ignored: Auto, no explicit theme", async ({
		page,
		context,
		baseURL,
	}) => {
		await setCookie(context, baseURL, "blue");
		await open(page, "/");
		await expect(html(page)).not.toHaveAttribute("data-theme", /.*/u);
		await expect(toggle(page)).toHaveAttribute("aria-label", "Theme: Auto. Switch to Light.");
	});

	test("the stored theme is applied before any script bundle loads (no flash)", async ({
		page,
		context,
		baseURL,
	}) => {
		await setCookie(context, baseURL, "dark");
		// Hydration never happens, so only the inline <head> script can have set the theme.
		await page.route("**/_astro/**/*.js", (route) => route.abort());
		await page.goto("/");
		await expect(html(page)).toHaveAttribute("data-theme", "dark");
		expect(luminance(await background(page))).toBeLessThan(0.05);
	});

	test("choosing a theme in the palette keeps it when the palette then navigates away", async ({
		page,
		context,
	}) => {
		await open(page, "/");
		await page.keyboard.press("Control+k");
		await page.keyboard.type("Theme: Dark");
		await page.getByRole("option", { name: "Theme: Dark" }).click();
		await expectMode(page, context, "dark");
		await page.keyboard.press("Control+k");
		await page.keyboard.type("Archive");
		await expect(page.getByRole("option", { name: "Archive", exact: true })).toBeVisible();
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/archive$/u);
		await expectMode(page, context, "dark");
	});
});

test.describe("what each mode actually looks like", () => {
	test("light and dark differ, dark is darker, both are readable", async ({
		page,
		context,
		baseURL,
	}) => {
		const results: Record<string, { bg: number; fg: number }> = {};
		for (const mode of ["light", "dark"] as const) {
			await setCookie(context, baseURL, mode);
			await open(page, POSTS[0]?.path ?? "/");
			const [bg, fg] = await page.evaluate(() => [
				getComputedStyle(document.body).backgroundColor,
				getComputedStyle(document.querySelector("h1") ?? document.body).color,
			]);
			results[mode] = { bg: luminance(bg), fg: luminance(fg) };
		}
		const light = results.light;
		const dark = results.dark;
		expect(light.bg).toBeGreaterThan(0.8);
		expect(dark.bg).toBeLessThan(0.05);
		for (const { bg, fg } of Object.values(results)) {
			const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
			expect(ratio).toBeGreaterThan(7);
		}
	});

	test("an explicit choice wins over the opposite OS setting, and Auto follows the OS", async ({
		page,
		context,
		baseURL,
	}) => {
		const cases = [
			{ os: "dark", cookie: "light", light: true },
			{ os: "light", cookie: "dark", light: false },
			{ os: "light", cookie: "system", light: true },
			{ os: "dark", cookie: "system", light: false },
		] as const;
		for (const c of cases) {
			await page.emulateMedia({ colorScheme: c.os });
			await setCookie(context, baseURL, c.cookie);
			await open(page, "/");
			const lum = luminance(await background(page));
			if (c.light) {
				expect(lum, `${c.cookie} on ${c.os} OS`).toBeGreaterThan(0.8);
			} else {
				expect(lum, `${c.cookie} on ${c.os} OS`).toBeLessThan(0.05);
			}
		}
	});

	test("Auto reacts live when the OS flips while the page is open", async ({ page }) => {
		await page.emulateMedia({ colorScheme: "light" });
		await open(page, "/");
		expect(luminance(await background(page))).toBeGreaterThan(0.8);
		await page.emulateMedia({ colorScheme: "dark" });
		await expect.poll(async () => luminance(await background(page))).toBeLessThan(0.05);
		await page.emulateMedia({ colorScheme: "light" });
		await expect.poll(async () => luminance(await background(page))).toBeGreaterThan(0.8);
	});

	test("code blocks recolour with the theme", async ({ page, context, baseURL }) => {
		const path = POSTS.find((p) => p.hasCode)?.path ?? "/";
		const surfaces: number[] = [];
		for (const mode of ["light", "dark"] as const) {
			await setCookie(context, baseURL, mode);
			await open(page, path);
			const bg = await page
				.locator(".code-block")
				.first()
				.evaluate((el) => getComputedStyle(el.querySelector("pre") ?? el).backgroundColor);
			surfaces.push(luminance(bg));
		}
		expect(surfaces[0]).toBeGreaterThan(surfaces[1] ?? 1);
	});
});

test.describe("the circular reveal", () => {
	test("normally the toggle runs one view transition, then cleans its marker up", async ({
		page,
	}) => {
		await open(page, "/");
		await page.evaluate(() => {
			const w = globalThis as unknown as { __vt: number };
			w.__vt = 0;
			const original = document.startViewTransition.bind(document);
			document.startViewTransition = ((update: () => void) => {
				w.__vt += 1;
				return original(update);
			}) as typeof document.startViewTransition;
		});
		await toggle(page).click();
		await expect(html(page)).toHaveAttribute("data-theme", "light");
		expect(await page.evaluate(() => (globalThis as unknown as { __vt: number }).__vt)).toBe(1);
		await expect(html(page)).not.toHaveAttribute("data-theme-vt", /.*/u);
	});

	test("with reduced motion the theme switches instantly, without a view transition", async ({
		browser,
		baseURL,
	}) => {
		const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
		const page = await context.newPage();
		const errors = watchErrors(page);
		await open(page, "/");
		await page.evaluate(() => {
			const w = globalThis as unknown as { __vt: number };
			w.__vt = 0;
			const original = document.startViewTransition.bind(document);
			document.startViewTransition = ((update: () => void) => {
				w.__vt += 1;
				return original(update);
			}) as typeof document.startViewTransition;
			new MutationObserver(() => {
				if (Object.hasOwn(document.documentElement.dataset, "themeVt")) {
					w.__vt += 100;
				}
			}).observe(document.documentElement, {
				attributes: true,
				attributeFilter: ["data-theme-vt"],
			});
		});
		await toggle(page).click();
		await expect(html(page)).toHaveAttribute("data-theme", "light");
		await toggle(page).click();
		await expect(html(page)).toHaveAttribute("data-theme", "dark");
		expect(await page.evaluate(() => (globalThis as unknown as { __vt: number }).__vt)).toBe(0);
		expect(errors).toEqual([]);
		await context.close();
	});
});
