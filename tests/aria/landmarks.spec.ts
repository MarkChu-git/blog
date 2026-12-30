import { expect, test } from "@playwright/test";

import { localePath, splitLocale } from "../../src/i18n/locale";
import { CHECKED_ROUTES } from "../e2e/routes";
import { openStable, routeSlug } from "../support/stabilize";

// What the masthead and the footer say, spelled out rather than read from the dictionaries.
const CHROME = {
	en: {
		site: "Mark’s Blog",
		nav: "Primary",
		menu: ["Writing", "Notes", "Series"],
		search: "Search (⌘K)",
		other: "中文",
		theme: String.raw`/Theme: (Auto|Light|Dark)\. Switch to (Auto|Light|Dark)\./`,
		archive: "Archive",
		shortcuts: "Shortcuts",
		credit: "Written in Inkstone (opens in new tab)",
	},
	zh: {
		site: "Mark’s Blog",
		nav: "主导航",
		menu: ["文章", "随想", "专题"],
		search: "搜索（⌘K）",
		other: "English",
		theme: "/主题：(跟随系统|浅色|深色)。切换到(跟随系统|浅色|深色)。/",
		archive: "归档",
		shortcuts: "快捷键",
		credit: "Written in Inkstone （在新标签页打开）",
	},
} as const;

const MENU = ["/posts", "/notes", "/series"];

// The nav item that should carry aria-current for a route (mirrors Masthead's isActive()).
function expectedCurrent(path: string): string | null {
	const { locale, path: page } = splitLocale(path);
	const at = MENU.findIndex((url) => page === url || page.startsWith(`${url}/`));
	return at === -1 ? null : CHROME[locale].menu[at];
}

for (const path of CHECKED_ROUTES) {
	const { locale } = splitLocale(path);
	const chrome = CHROME[locale];
	const href = (url: string) => localePath(locale, url);
	test(`${path} has its landmarks, and they say what they should`, async ({ page }) => {
		await openStable(page, path, "light");
		const nav = page.getByRole("navigation", { name: chrome.nav });
		await expect.soft(page.getByRole("banner")).toHaveCount(1);
		await expect.soft(page.getByRole("main")).toHaveCount(1);
		await expect.soft(page.getByRole("contentinfo")).toHaveCount(1);
		await expect.soft(nav).toHaveCount(1);

		await expect.soft(page.getByRole("banner")).toMatchAriaSnapshot(`
			- banner:
			  - /children: equal
			  - link "${chrome.site}":
			    - /url: ${href("/")}
			  - navigation "${chrome.nav}":
			    - list:
			      - /children: equal
			      - listitem:
			        - link "${chrome.menu[0]}":
			          - /url: ${href("/posts")}
			      - listitem:
			        - link "${chrome.menu[1]}":
			          - /url: ${href("/notes")}
			      - listitem:
			        - link "${chrome.menu[2]}":
			          - /url: ${href("/series")}
			  - link "${chrome.search}":
			    - /url: ${href("/search")}
			  - link "${chrome.other}":
			    - /url: /^\\//
			  - 'button ${chrome.theme}'
		`);
		await expect.soft(page.getByRole("contentinfo")).toMatchAriaSnapshot(`
			- contentinfo:
			  - /children: equal
			  - list:
			    - listitem:
			      - link "RSS":
			        - /url: ${href("/rss.xml")}
			    - listitem:
			      - link "${chrome.archive}":
			        - /url: ${href("/archive")}
			    - listitem:
			      - button "${chrome.shortcuts}"
			  - paragraph:
			    - text: /© \\d{4} ${chrome.site}/
			    - link "${chrome.credit}":
			      - /url: https://inkstone.tuuhub.com
		`);

		const current = nav.locator("[aria-current]");
		const expected = expectedCurrent(path);
		await expect.soft(current).toHaveCount(expected ? 1 : 0);
		if (expected) {
			await expect.soft(current).toHaveText(expected);
			await expect.soft(current).toHaveAttribute("aria-current", "page");
		}

		// The player of another site takes the place of its card when somebody is near.
		for (const player of await page.locator(".embed-own").all()) {
			await player.scrollIntoViewIfNeeded();
			await expect(player.locator(".embed-wait")).toBeHidden();
		}
		await expect.soft(page.getByRole("main")).toMatchAriaSnapshot({
			name: `main-${routeSlug(path)}.aria.yml`,
		});
	});
}

test.describe("the 404 page", () => {
	test("is a main landmark with a heading and a way home", async ({ page }) => {
		await openStable(page, "/definitely-not-a-page", "light", 404);
		await expect(page.getByRole("main")).toMatchAriaSnapshot(`
			- main:
			  - heading "404" [level=1]
			  - text: The page you're looking for doesn't exist.
			  - link "Go back home":
			    - /url: /
		`);
	});

	test("keeps the same banner and footer landmarks", async ({ page }) => {
		await openStable(page, "/definitely-not-a-page", "light", 404);
		await expect(page.getByRole("banner")).toHaveCount(1);
		await expect(page.getByRole("contentinfo")).toHaveCount(1);
		await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
	});
});
