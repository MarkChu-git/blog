import { expect, test } from "@playwright/test";

import { localePath, splitLocale } from "../../src/i18n/locale";
import { ROUTES } from "../e2e/routes";
import { openStable, routeSlug } from "../support/stabilize";

// What the masthead and the footer say, spelled out rather than read from the dictionaries.
const CHROME = {
	en: {
		site: "Mark’s Blog",
		nav: "Primary",
		menu: ["Writing", "Notes", "Series", "About"],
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
		menu: ["文章", "随想", "专题", "关于"],
		search: "搜索（⌘K）",
		other: "English",
		theme: "/主题：(跟随系统|浅色|深色)。切换到(跟随系统|浅色|深色)。/",
		archive: "归档",
		shortcuts: "快捷键",
		credit: "Written in Inkstone （在新标签页打开）",
	},
} as const;

const MENU = ["/posts", "/notes", "/series", "/pages/about"];

// The nav item that should carry aria-current for a route (mirrors Masthead's isActive()).
function expectedCurrent(path: string): string | null {
	const { locale, path: page } = splitLocale(path);
	const at = MENU.findIndex((url) => page === url || page.startsWith(`${url}/`));
	return at === -1 ? null : CHROME[locale].menu[at];
}

for (const path of ROUTES) {
	const { locale } = splitLocale(path);
	const chrome = CHROME[locale];
	const href = (url: string) => localePath(locale, url);
	test.describe(path, () => {
		test("the masthead exposes the name, primary nav, search and theme toggle", async ({
			page,
		}) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("banner")).toMatchAriaSnapshot(`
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
				      - listitem:
				        - link "${chrome.menu[3]}":
				          - /url: ${href("/pages/about")}
				  - link "${chrome.search}":
				    - /url: ${href("/search")}
				  - link "${chrome.other}":
				    - /url: /^\\//
				  - 'button ${chrome.theme}'
			`);
		});

		test("the footer exposes feed, archive, shortcuts, copyright and the external credit", async ({
			page,
		}) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("contentinfo")).toMatchAriaSnapshot(`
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
		});

		test("has one banner, one main, one contentinfo and one Primary nav", async ({ page }) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("banner")).toHaveCount(1);
			await expect(page.getByRole("main")).toHaveCount(1);
			await expect(page.getByRole("contentinfo")).toHaveCount(1);
			await expect(page.getByRole("navigation", { name: chrome.nav })).toHaveCount(1);
		});

		test("marks the current section in the nav with aria-current", async ({ page }) => {
			await openStable(page, path, "light");
			const current = page.getByRole("navigation", { name: chrome.nav }).locator("[aria-current]");
			const expected = expectedCurrent(path);
			if (expected) {
				await expect(current).toHaveCount(1);
				await expect(current).toHaveText(expected);
				await expect(current).toHaveAttribute("aria-current", "page");
			} else {
				await expect(current).toHaveCount(0);
			}
		});

		test("the main landmark matches its recorded accessibility tree", async ({ page }) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("main")).toMatchAriaSnapshot({
				name: `main-${routeSlug(path)}.aria.yml`,
			});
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
