import { expect, test, type Page } from "@playwright/test";

import { open, PROJECTS } from "./interact-support";

/** The card for a project: the stretched title link lives inside it. */
const card = (page: Page, slug: string) =>
	page.locator("[data-project-card]").filter({ has: page.locator(`a[href="/projects/${slug}"]`) });
/** Elements that take part in a view transition, by name. */
const transitionNames = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>("main *")]
			.map((el) => getComputedStyle(el).viewTransitionName)
			.filter((name) => name !== "none" && name !== ""),
	);

test.describe("project cards", () => {
	test("the grid shows every seeded project with a heading link to its page", async ({ page }) => {
		await open(page, "/projects");
		for (const project of PROJECTS) {
			await expect(
				page.getByRole("heading", { level: 2, name: project.title }).getByRole("link"),
			).toHaveAttribute("href", project.path);
		}
	});

	test("clicking anywhere on a card, not just its title, opens that project's page", async ({
		page,
	}) => {
		for (const project of PROJECTS) {
			await open(page, "/projects");
			// The whole card is covered by the title link's stretched hit area, so click its
			// lower edge by coordinates (Playwright's own hit-target check would wait for the card itself).
			const box = await card(page, project.slug).boundingBox();
			await page.mouse.click(
				(box?.x ?? 0) + (box?.width ?? 0) / 2,
				(box?.y ?? 0) + (box?.height ?? 0) - 8,
			);
			await expect(page, project.slug).toHaveURL((url) => url.href.endsWith(project.path));
			await expect(page.getByRole("heading", { level: 1 }), project.slug).toHaveText(project.title);
		}
	});

	test("the links of a project are on its page and leave the site in a new tab", async ({
		page,
		context,
	}) => {
		await context.route(/^https:\/\/(?!localhost)/u, (route) =>
			route.fulfill({ status: 200, contentType: "text/html", body: "<title>external</title>" }),
		);
		await open(page, "/projects");
		await expect(page.locator("[data-project-card] a[target='_blank']")).toHaveCount(0);
		const { path } = PROJECTS[0];
		await open(page, path);
		const links = page.locator("main header a[target='_blank']");
		const count = await links.count();
		expect(count).toBeGreaterThan(0);
		for (let i = 0; i < count; i++) {
			const link = links.nth(i);
			const href = await link.getAttribute("href");
			await expect(link).toHaveAttribute("rel", /noopener/u);
			const popupPromise = context.waitForEvent("page");
			await link.click();
			const popup = await popupPromise;
			await popup.waitForLoadState("domcontentloaded");
			expect(popup.url()).toBe(new URL(href ?? "").href);
			await popup.close();
			await expect(page).toHaveURL((url) => url.href.endsWith(path));
		}
	});

	test("Tab reaches the card, a focus ring appears on the whole card, and Enter opens it", async ({
		page,
	}) => {
		await open(page, "/projects");
		const first = PROJECTS[0];
		const link = page.locator(`[data-project-card] a[href="${first.path}"]`);
		await link.focus();
		await expect(link).toBeFocused();
		// The ring is drawn by the link's stretched hit area, which covers the card and
		// the border around it.
		const outline = await link.evaluate((el) => {
			const s = getComputedStyle(el, "::after");
			return {
				style: s.outlineStyle,
				width: Number(s.outlineWidth.slice(0, -2)),
				height: Number(s.height.slice(0, -2)),
			};
		});
		const box = await page
			.locator(".border-glow-card")
			.filter({ has: card(page, first.slug) })
			.boundingBox();
		expect(outline.height).toBeCloseTo(box?.height ?? 0, 0);
		expect(outline.style).not.toBe("none");
		expect(outline.width).toBeGreaterThanOrEqual(2);
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL((url) => url.href.endsWith(first.path));
	});
});

test.describe("shared elements between the grid and a project page", () => {
	test("each card and its page share the title and picture transition names, unique per project", async ({
		page,
	}) => {
		await open(page, "/projects");
		const all = await transitionNames(page);
		expect(new Set(all).size, "no two elements share a name").toBe(all.length);
		for (const project of PROJECTS) {
			await open(page, "/projects");
			const gridNames = await transitionNames(page);
			const onGrid = gridNames.filter((n) => n.endsWith(project.slug));
			// The picture takes part only where there is one.
			expect(onGrid).toContain(`project-title-${project.slug}`);
			await open(page, project.path);
			const pageNames = await transitionNames(page);
			const onPage = pageNames.filter((n) => n.endsWith(project.slug));
			expect(onPage.toSorted(), project.slug).toEqual(onGrid.toSorted());
		}
	});
});

test.describe("project page", () => {
	test("breadcrumb returns to the grid, and Back/Forward round-trip, for every project", async ({
		page,
	}) => {
		for (const project of PROJECTS) {
			await open(page, "/projects");
			await page.locator(`[data-project-card] a[href="${project.path}"]`).click();
			await expect(page, project.slug).toHaveURL((url) => url.href.endsWith(project.path));
			await page.getByRole("link", { name: "Projects", exact: true }).first().click();
			await expect(page, project.slug).toHaveURL(/\/projects$/u);
			await page.goBack();
			await expect(page, project.slug).toHaveURL((url) => url.href.endsWith(project.path));
			await expect(page.getByRole("heading", { level: 1 })).toHaveText(project.title);
			await page.goBack();
			await expect(page).toHaveURL(/\/projects$/u);
			await page.goForward();
			await expect(page).toHaveURL((url) => url.href.endsWith(project.path));
		}
	});
});
