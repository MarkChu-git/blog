import { expect, test } from "@playwright/test";

import { ROUTES } from "../e2e/routes";
import { openStable, routeSlug } from "../support/stabilize";

// The nav item that should carry aria-current for a route (mirrors Masthead's isActive()).
const NAV: { label: string; url: string }[] = [
	{ label: "Writing", url: "/posts" },
	{ label: "Notes", url: "/notes" },
	{ label: "Projects", url: "/projects" },
	{ label: "About", url: "/pages/about" },
];

function expectedCurrent(path: string): string | null {
	return NAV.find((n) => path === n.url || path.startsWith(`${n.url}/`))?.label ?? null;
}

for (const path of ROUTES) {
	test.describe(path, () => {
		test("the masthead exposes the name, primary nav, search and theme toggle", async ({
			page,
		}) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("banner")).toMatchAriaSnapshot(`
				- banner:
				  - /children: equal
				  - link /Mark’s Blog/:
				    - /url: /
				    - img "Mark’s Blog"
				  - navigation "Primary":
				    - list:
				      - /children: equal
				      - listitem:
				        - link "Writing":
				          - /url: /posts
				      - listitem:
				        - link "Notes":
				          - /url: /notes
				      - listitem:
				        - link "Projects":
				          - /url: /projects
				      - listitem:
				        - link "About":
				          - /url: /pages/about
				  - link "Search (⌘K)":
				    - /url: /search
				  - 'button /Theme: (Auto|Light|Dark)\\. Switch to (Auto|Light|Dark)\\./'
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
				        - /url: /rss.xml
				    - listitem:
				      - link "Archive":
				        - /url: /archive
				    - listitem:
				      - button "Shortcuts"
				  - paragraph:
				    - text: /© \\d{4} Mark’s Blog/
				    - link "Built with EmDash (opens in new tab)":
				      - /url: https://emdashcms.com
			`);
		});

		test("has one banner, one main, one contentinfo and one Primary nav", async ({ page }) => {
			await openStable(page, path, "light");
			await expect(page.getByRole("banner")).toHaveCount(1);
			await expect(page.getByRole("main")).toHaveCount(1);
			await expect(page.getByRole("contentinfo")).toHaveCount(1);
			await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(1);
		});

		test("marks the current section in the nav with aria-current", async ({ page }) => {
			await openStable(page, path, "light");
			const current = page.getByRole("navigation", { name: "Primary" }).locator("[aria-current]");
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
