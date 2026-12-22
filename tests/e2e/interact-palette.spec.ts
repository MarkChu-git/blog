import { expect, test, type Page } from "@playwright/test";

import { PATH, TITLE } from "../support/seed-content";
import { watchErrors } from "./helpers";
import { hydrated, MENU, open, POSTS } from "./interact-support";

const dialog = (page: Page) => page.getByRole("dialog", { name: "Search and commands" });
const input = (page: Page) => page.getByRole("combobox", { name: "Search commands" });
const options = (page: Page) => dialog(page).getByRole("option");
const option = (page: Page, name: string | RegExp) =>
	dialog(page).getByRole("option", { name, exact: typeof name === "string" });

/** Names of the highlighted option, resolved through aria-activedescendant. */
function highlighted(page: Page): Promise<string | null> {
	return input(page).evaluate((el) => {
		const id = el.getAttribute("aria-activedescendant");
		return id ? (document.querySelector(`#${id}`)?.textContent ?? null) : null;
	});
}

async function openPalette(page: Page, path = "/") {
	await open(page, path);
	await page.keyboard.press("Control+k");
	await expect(dialog(page)).toBeVisible();
	await expect(input(page)).toBeFocused();
}

/** Local commands that are always offered: the menu plus Archive and RSS. */
const GO_TO = [...MENU.map((m) => m.label), "Archive", "RSS feed", "中文"];
const THEMES = ["Theme: Light", "Theme: Dark", "Theme: System"];

test.describe("opening and closing", () => {
	test("Ctrl+K and ⌘K open a modal dialog named for what it does", async ({ page }) => {
		await open(page, "/");
		await page.keyboard.press("Meta+k");
		await expect(dialog(page)).toBeVisible();
		await expect(input(page)).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toBeHidden();
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeVisible();
		await expect(input(page)).toBeFocused();
		await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
		await expect(input(page)).toHaveAttribute("aria-expanded", "true");
		await expect(input(page)).toHaveAttribute("aria-autocomplete", "list");
	});

	test("the shortcut is a toggle: pressing it again closes the palette", async ({ page }) => {
		await openPalette(page);
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeHidden();
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeVisible();
	});

	test("Escape closes it", async ({ page }) => {
		await openPalette(page);
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toBeHidden();
	});

	test("clicking the backdrop outside the dialog closes it", async ({ page }) => {
		await openPalette(page);
		await page.mouse.click(5, 5);
		await expect(dialog(page)).toBeHidden();
	});

	test("the search icon opens the palette instead of navigating, yet stays a real /search link without JavaScript", async ({
		page,
	}) => {
		await open(page, "/posts");
		const icon = page.getByRole("link", { name: "Search (⌘K)" });
		await expect(icon).toHaveAttribute("href", "/search");
		await icon.click();
		await expect(dialog(page)).toBeVisible();
		await expect(page).toHaveURL(/\/posts$/u);
	});

	test("the palette code is not fetched until the first time it is opened", async ({ page }) => {
		const chunks: string[] = [];
		page.on("request", (r) => {
			if (/CommandMenu/u.test(r.url())) {
				chunks.push(r.url());
			}
		});
		await open(page, "/");
		expect(chunks).toEqual([]);
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeVisible();
		expect(chunks.length).toBeGreaterThan(0);
	});

	test("pointing at the search icon already fetches the palette, without opening it", async ({
		page,
	}) => {
		await open(page, "/");
		const fetched = page.waitForRequest(/CommandMenu/u);
		await page.getByRole("link", { name: "Search (⌘K)" }).hover();
		await fetched;
		await expect(dialog(page)).toBeHidden();
	});

	test("Escape returns focus to the search icon that opened it", async ({ page }) => {
		await open(page, "/");
		await page.getByRole("link", { name: "Search (⌘K)" }).click();
		await expect(input(page)).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toBeHidden();
		await expect(page.getByRole("link", { name: "Search (⌘K)" })).toBeFocused();
	});

	test("Escape returns focus to whatever had it before the shortcut was used", async ({ page }) => {
		await open(page, "/");
		const toggle = page.getByRole("button", { name: /^Theme:/u });
		await toggle.focus();
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeVisible();
		await expect(input(page)).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toBeHidden();
		await expect(toggle).toBeFocused();
	});

	test("reopening starts from an empty query and the full command list", async ({ page }) => {
		await openPalette(page);
		await page.keyboard.type("static");
		await expect(option(page, /Case for Static/u)).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toBeHidden();
		await page.keyboard.press("Control+k");
		await expect(input(page)).toHaveValue("");
		await expect(options(page)).toHaveCount(GO_TO.length + THEMES.length);
	});

	test("Tab does not leak focus out of the open dialog", async ({ page }) => {
		await openPalette(page);
		for (let i = 0; i < 6; i++) {
			await page.keyboard.press("Tab");
			const inside = await page.evaluate(() => !!document.activeElement?.closest("dialog"));
			expect(inside, `focus after ${i + 1} Tab presses`).toBe(true);
		}
	});

	test("Ctrl+K opens the palette on every kind of page, including the 404", async ({ page }) => {
		for (const path of [
			"/",
			"/posts",
			POSTS[0]?.path ?? "/",
			"/projects",
			PATH.doc,
			"/notes",
			"/search",
			"/this-page-does-not-exist",
		]) {
			await open(page, path);
			await page.keyboard.press("Control+k");
			await expect(dialog(page), path).toBeVisible();
			await expect(input(page), path).toBeFocused();
		}
	});

	test("Ctrl+K even steals the shortcut from the search page's own text field", async ({
		page,
	}) => {
		await open(page, "/search");
		await page.getByRole("searchbox").focus();
		await page.keyboard.press("Control+k");
		await expect(dialog(page)).toBeVisible();
		await expect(input(page)).toBeFocused();
	});
});

test.describe("what is listed", () => {
	test("with an empty query: every command, in two groups, and a footer that teaches the keys", async ({
		page,
	}) => {
		await openPalette(page);
		await expect(options(page)).toHaveText([...GO_TO, ...THEMES]);
		await expect(dialog(page).getByRole("group", { name: "Go to" }).getByRole("option")).toHaveText(
			GO_TO,
		);
		await expect(
			dialog(page).getByRole("group", { name: "Appearance" }).getByRole("option"),
		).toHaveText(THEMES);
		for (const hint of ["Navigate", "Select", "Close"]) {
			await expect(dialog(page)).toContainText(hint);
		}
		expect(await highlighted(page)).toBeNull();
	});
});

test.describe("typing filters the list", () => {
	test('"THEME" (any case) narrows to exactly the three theme commands', async ({ page }) => {
		await openPalette(page);
		await page.keyboard.type("THEME");
		await expect(dialog(page).getByRole("group", { name: "Appearance" })).toBeVisible();
		for (const t of THEMES) {
			await expect(option(page, t)).toBeVisible();
		}
		await expect(option(page, "Archive")).toHaveCount(0);
	});

	test("a query with no match says so, and erasing it brings the whole list back", async ({
		page,
	}) => {
		await openPalette(page);
		await page.keyboard.type("zzzqqxxnotathing");
		await expect(dialog(page)).toContainText("Nothing found");
		await expect(options(page)).toHaveCount(0);
		await input(page).fill("");
		await expect(options(page)).toHaveCount(GO_TO.length + THEMES.length);
	});

	test("site content is searched through the API and listed under its collection", async ({
		page,
	}) => {
		await openPalette(page);
		await page.keyboard.type("cloudflare");
		await expect(
			dialog(page).getByRole("group", { name: "Docs" }).getByRole("option", {
				name: TITLE.docDeploy,
			}),
		).toBeVisible();
		await expect(
			dialog(page).getByRole("group", { name: "Writing" }).getByRole("option").first(),
		).toBeVisible();
		await expect(
			dialog(page).getByRole("group", { name: "Projects" }).getByRole("option", {
				name: TITLE.projectTemplate,
			}),
		).toBeVisible();
		await input(page).fill("light-dark");
		await expect(
			dialog(page)
				.getByRole("group", { name: "Notes" })
				.getByRole("option", {
					name: /light-dark\(\)/u,
				}),
		).toBeVisible();
		// A search hit for a page the menu already lists is shown once, as the menu entry.
		const searched = page.waitForResponse((r) => {
			const url = new URL(r.url());
			return url.pathname.endsWith("/api/search") && url.searchParams.get("q") === "about";
		});
		await input(page).fill("about");
		await searched;
		await expect(
			dialog(page).getByRole("group", { name: "Go to" }).getByRole("option", {
				name: TITLE.page,
				exact: true,
			}),
		).toBeVisible();
		await expect(dialog(page).getByRole("option", { name: TITLE.page, exact: true })).toHaveCount(
			1,
		);
	});

	test("local commands come before API results for the same query", async ({ page }) => {
		await openPalette(page);
		await page.keyboard.type("notes");
		await expect(option(page, "Notes")).toBeVisible();
		await expect(option(page, TITLE.postTwo)).toBeVisible();
		const names = await options(page).allTextContents();
		expect(names.indexOf("Notes")).toBeLessThan(names.indexOf(TITLE.postTwo));
	});

	test("the API is asked from two characters on, with the query URL-encoded", async ({ page }) => {
		const seen: URL[] = [];
		page.on("request", (r) => {
			if (r.url().includes("/_emdash/api/search")) {
				seen.push(new URL(r.url()));
			}
		});
		await openPalette(page);
		await page.keyboard.type("s");
		await expect(options(page).first()).toBeVisible();
		expect(seen).toEqual([]);
		await page.keyboard.type("t&b=c d");
		await expect.poll(() => seen.at(-1)?.searchParams.get("q")).toBe("st&b=c d");
		expect(seen.at(-1)?.searchParams.get("limit")).toBe("8");
		expect(seen.at(-1)?.search).not.toContain("&b=c");
	});

	test("if the search API fails, local commands still work and nothing blows up", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		await page.route("**/_emdash/api/search*", (route) =>
			route.fulfill({ status: 500, body: "boom" }),
		);
		await openPalette(page);
		await page.keyboard.type("archive");
		await expect(option(page, "Archive")).toBeVisible();
		await expect(option(page, /EmDash from Scratch/u)).toHaveCount(0);
		expect(errors.filter((e) => !e.includes("500"))).toEqual([]);
		// ...and the same when the connection drops outright.
		await page.unroute("**/_emdash/api/search*");
		await page.route("**/_emdash/api/search*", (route) => route.abort());
		await input(page).fill("series");
		await expect(option(page, "Series")).toBeVisible();
		await expect(dialog(page)).toBeVisible();
	});

	test("hostile input is treated as plain text: no markup, no dialogs, no errors", async ({
		page,
	}) => {
		const errors = watchErrors(page);
		let dialogs = 0;
		page.on("dialog", (d) => {
			dialogs += 1;
			void d.dismiss();
		});
		await openPalette(page);
		for (const hostile of [
			"<img src=x onerror=alert(1)>",
			"';--",
			'"><svg onload=alert(1)>',
			"%00%",
		]) {
			await input(page).fill(hostile);
			await expect(input(page)).toHaveValue(hostile);
			await expect(dialog(page).locator("img[src='x'], svg[onload]")).toHaveCount(0);
		}
		expect(dialogs).toBe(0);
		expect(errors).toEqual([]);
	});
});

test.describe("keyboard selection", () => {
	test("nothing is highlighted at first; ArrowDown/ArrowUp walk the list, across the group boundary", async ({
		page,
	}) => {
		await openPalette(page);
		expect(await highlighted(page)).toBeNull();
		await page.keyboard.press("ArrowDown");
		expect(await highlighted(page)).toBe(GO_TO[0]);
		const id = await input(page).getAttribute("aria-activedescendant");
		await expect(page.locator(`[id="${id}"]`)).toHaveAttribute("role", "option");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("ArrowDown");
		expect(await highlighted(page)).toBe(GO_TO[2]);
		await page.keyboard.press("ArrowUp");
		expect(await highlighted(page)).toBe(GO_TO[1]);
		for (let i = 0; i < GO_TO.length - 1; i++) {
			await page.keyboard.press("ArrowDown");
		}
		expect(await highlighted(page)).toBe(THEMES[0]);
	});

	for (const item of MENU) {
		test(`type "${item.label}", ArrowDown, Enter goes to ${item.url}`, async ({ page }) => {
			await openPalette(page);
			await page.keyboard.type(item.label);
			await expect(option(page, item.label)).toBeVisible();
			await page.keyboard.press("ArrowDown");
			expect(await highlighted(page)).toBe(item.label);
			await page.keyboard.press("Enter");
			await expect(page).toHaveURL((url) => url.href.endsWith(item.url));
			await expect(page.locator("h1")).toBeVisible();
		});
	}

	test("Archive and the RSS feed are commands too", async ({ page }) => {
		await openPalette(page);
		await page.keyboard.type("archive");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/archive$/u);
		await hydrated(page);
		await page.keyboard.press("Control+k");
		await expect(input(page)).toBeFocused();
		await page.keyboard.type("rss");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/rss\.xml$/u);
	});

	test("clicking an option works like Enter, and the palette is gone on the new page", async ({
		page,
	}) => {
		await openPalette(page);
		await option(page, "Series").click();
		await expect(page).toHaveURL(/\/series$/u);
		await expect(page.locator("h1")).toBeVisible();
		await expect(dialog(page)).toBeHidden();
	});

	test("Enter with nothing highlighted does not navigate or close by accident", async ({
		page,
	}) => {
		await openPalette(page);
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/$/u);
	});
});

test("every article can be found by its title and opened from the palette", async ({ page }) => {
	test.setTimeout(120_000);
	await openPalette(page);
	for (const post of POSTS) {
		await input(page).fill(post.title);
		const hit = dialog(page)
			.getByRole("group", { name: "Writing" })
			.getByRole("option", { name: post.title, exact: true });
		await expect(hit, post.title).toBeVisible();
	}
	const last = POSTS.at(-1);
	expect(last).toBeDefined();
	await input(page).fill(last?.title ?? "");
	await dialog(page)
		.getByRole("option", { name: last?.title ?? "", exact: true })
		.click();
	await expect(page).toHaveURL((url) => url.href.endsWith(last?.path ?? ""));
	await expect(page.locator("h1")).toHaveText(last?.title ?? "");
});

test.describe("theme commands", () => {
	test("Light and Dark apply and store the theme, close the palette and move the masthead toggle", async ({
		page,
		context,
	}) => {
		const cookie = async () => {
			const cookies = await context.cookies();
			return cookies.find((c) => c.name === "theme")?.value;
		};
		await openPalette(page);
		await page.keyboard.type("theme");
		await option(page, "Theme: Light").click();
		await expect(dialog(page)).toBeHidden();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
		await expect.poll(cookie).toBe("light");
		await page.keyboard.press("Control+k");
		await page.keyboard.type("theme");
		await option(page, "Theme: Dark").click();
		await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
		await expect.poll(cookie).toBe("dark");
		await expect(page.getByRole("button", { name: /^Theme:/u })).toHaveAttribute(
			"aria-label",
			"Theme: Dark. Switch to Auto.",
		);
	});

	test('"Theme: System" removes the explicit theme again', async ({ page, context, baseURL }) => {
		await context.addCookies([{ name: "theme", value: "dark", url: baseURL ?? "" }]);
		await openPalette(page);
		await page.keyboard.type("system");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/u);
		await expect
			.poll(async () => {
				const cookies = await context.cookies();
				return cookies.find((c) => c.name === "theme")?.value;
			})
			.toBe("system");
		await expect(page.getByRole("button", { name: /^Theme:/u })).toHaveAttribute(
			"aria-label",
			"Theme: Auto. Switch to Light.",
		);
	});
});

test.describe("on a phone", () => {
	test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

	test("it opens from the search icon, fits inside the screen, and a tap on a result navigates", async ({
		page,
	}) => {
		await open(page, "/");
		await page.getByRole("link", { name: "Search (⌘K)" }).tap();
		await expect(dialog(page)).toBeVisible();
		const box = await dialog(page).boundingBox();
		expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
		expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(360);
		await option(page, "Archive").tap();
		await expect(page).toHaveURL(/\/archive$/u);
	});
});
