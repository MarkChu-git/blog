import { expect, test, type Locator, type Page } from "@playwright/test";

import { open, PROJECTS } from "./interact-support";

/** The card for a project: the stretched title link lives inside it. */
const card = (page: Page, slug: string) =>
	page.locator(".spotlight-card").filter({ has: page.locator(`a[href="/projects/${slug}"]`) });
const tilt = (page: Page, slug: string) =>
	page.locator(".tilt").filter({ has: page.locator(`a[href="/projects/${slug}"]`) });

const tiltVars = (el: Locator) =>
	el.evaluate((node) => ({
		tx: Number((node as HTMLElement).style.getPropertyValue("--tx") || "0"),
		ty: Number((node as HTMLElement).style.getPropertyValue("--ty") || "0"),
		tilting: Object.hasOwn((node as HTMLElement).dataset, "tilting"),
		transform: getComputedStyle(node).transform,
	}));

const tiltState = async (page: Page, slug: string) => {
	const vars = await tiltVars(tilt(page, slug));
	return vars.tilting;
};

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

	for (const project of PROJECTS) {
		test(`${project.slug}: the card tilts toward the pointer and settles flat when it leaves`, async ({
			page,
		}) => {
			await open(page, "/projects");
			const box = await card(page, project.slug).boundingBox();
			expect(box).not.toBeNull();
			const { x = 0, y = 0, width = 0, height = 0 } = box ?? {};

			await page.mouse.move(x + width * 0.1, y + height * 0.1);
			await page.mouse.move(x + width * 0.15, y + height * 0.15);
			await expect.poll(() => tiltState(page, project.slug)).toBe(true);
			const topLeft = await tiltVars(tilt(page, project.slug));
			expect(topLeft.tx).toBeLessThan(-0.5);
			expect(topLeft.ty).toBeLessThan(-0.5);
			expect(topLeft.transform).not.toBe("none");

			await page.mouse.move(x + width * 0.9, y + height * 0.9);
			await page.mouse.move(x + width * 0.85, y + height * 0.85);
			await expect
				.poll(async () => {
					const v = await tiltVars(tilt(page, project.slug));
					return v.tx;
				})
				.toBeGreaterThan(0.5);
			const bottomRight = await tiltVars(tilt(page, project.slug));
			expect(bottomRight.ty).toBeGreaterThan(0.5);

			await page.mouse.move(2, 2);
			await expect.poll(() => tiltState(page, project.slug)).toBe(false);
			await expect
				.poll(async () => {
					const v = await tiltVars(tilt(page, project.slug));
					return Math.abs(v.tx) + Math.abs(v.ty);
				})
				.toBe(0);
		});
	}

	test("the spotlight glow switches on under the pointer and off again after it leaves", async ({
		page,
	}) => {
		await open(page, "/projects");
		const first = PROJECTS[0];
		const light = card(page, first.slug).locator(".spotlight-card__light");
		const opacity = () => light.evaluate((el) => Number(getComputedStyle(el).opacity));
		expect(await opacity()).toBe(0);
		const box = await card(page, first.slug).boundingBox();
		await page.mouse.move((box?.x ?? 0) + 60, (box?.y ?? 0) + 60);
		await page.mouse.move((box?.x ?? 0) + 80, (box?.y ?? 0) + 70);
		await expect.poll(opacity).toBeGreaterThan(0.05);
		await page.mouse.move(2, 2);
		await expect.poll(opacity, { timeout: 8000 }).toBeLessThan(0.02);
	});

	test("clicking anywhere on a card, not just its title, opens that project's page", async ({
		page,
	}) => {
		for (const project of PROJECTS) {
			await open(page, "/projects");
			// The whole card is covered by the title link's stretched hit area, so click the media's
			// centre by coordinates (Playwright's own hit-target check would wait for the media itself).
			const box = await card(page, project.slug)
				.locator("div[style*='view-transition-name']")
				.first()
				.boundingBox();
			await page.mouse.click(
				(box?.x ?? 0) + (box?.width ?? 0) / 2,
				(box?.y ?? 0) + (box?.height ?? 0) / 2,
			);
			await expect(page, project.slug).toHaveURL((url) => url.href.endsWith(project.path));
			await expect(page.getByRole("heading", { level: 1 }), project.slug).toHaveText(project.title);
		}
	});

	test("Visit and Source links leave the site in a new tab and do not trigger the card", async ({
		page,
		context,
	}) => {
		await context.route(/^https:\/\/(?!localhost)/u, (route) =>
			route.fulfill({ status: 200, contentType: "text/html", body: "<title>external</title>" }),
		);
		await open(page, "/projects");
		const links = page.locator(".spotlight-card a[target='_blank']");
		const count = await links.count();
		expect(count).toBeGreaterThanOrEqual(2);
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
			await expect(page).toHaveURL(/\/projects$/u);
		}
	});

	test("with reduced motion the cards stay flat", async ({ browser, baseURL }) => {
		const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
		const page = await context.newPage();
		await open(page, "/projects");
		const slug = PROJECTS[0]?.slug ?? "";
		const box = await card(page, slug).boundingBox();
		await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20);
		await page.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + 40);
		await page.waitForTimeout(300);
		const v = await tiltVars(tilt(page, slug));
		expect(v.tilting).toBe(false);
		expect(v.tx).toBe(0);
		expect(v.transform).toBe("none");
		await context.close();
	});

	test("on a touch device (no hover) the cards never tilt", async ({ browser, baseURL }) => {
		const context = await browser.newContext({
			baseURL,
			viewport: { width: 412, height: 915 },
			hasTouch: true,
			isMobile: true,
		});
		const page = await context.newPage();
		await open(page, "/projects");
		const slug = PROJECTS[0]?.slug ?? "";
		expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false);
		const box = await card(page, slug).boundingBox();
		await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20);
		await page.mouse.move((box?.x ?? 0) + 60, (box?.y ?? 0) + 60);
		await page.waitForTimeout(300);
		expect(await tiltState(page, slug)).toBe(false);
		await context.close();
	});

	test("Tab reaches the card, a focus ring appears on the whole card, and Enter opens it", async ({
		page,
	}) => {
		await open(page, "/projects");
		const first = PROJECTS[0];
		const link = page.locator(`.spotlight-card a[href="${first.path}"]`);
		await link.focus();
		await expect(link).toBeFocused();
		const outline = await card(page, first.slug).evaluate((el) => {
			const s = getComputedStyle(el);
			return { style: s.outlineStyle, width: Number(s.outlineWidth.slice(0, -2)) };
		});
		expect(outline.style).not.toBe("none");
		expect(outline.width).toBeGreaterThanOrEqual(2);
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL((url) => url.href.endsWith(first.path));
	});
});

test.describe("shared elements between the grid and a project page", () => {
	test("each card and its page share the title transition name (and the media name when the page has an image), unique per project", async ({
		page,
	}) => {
		await open(page, "/projects");
		const all = await transitionNames(page);
		expect(new Set(all).size, "no two elements share a name").toBe(all.length);
		for (const project of PROJECTS) {
			await open(page, "/projects");
			const gridNames = await transitionNames(page);
			const onGrid = gridNames.filter((n) => n.endsWith(project.slug));
			expect(onGrid.toSorted()).toEqual([
				`project-media-${project.slug}`,
				`project-title-${project.slug}`,
			]);
			await open(page, project.path);
			const pageNames = await transitionNames(page);
			const onPage = pageNames.filter((n) => n.endsWith(project.slug));
			// The page only renders the hero media element (and its name) when the project has an image.
			const hasHero = (await page.locator("main img").count()) > 0;
			expect(onPage.toSorted(), project.slug).toEqual(
				hasHero ? onGrid.toSorted() : [`project-title-${project.slug}`],
			);
		}
	});
});

test.describe("project page", () => {
	test("breadcrumb returns to the grid, and Back/Forward round-trip, for every project", async ({
		page,
	}) => {
		for (const project of PROJECTS) {
			await open(page, "/projects");
			await page.locator(`.spotlight-card a[href="${project.path}"]`).click();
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
