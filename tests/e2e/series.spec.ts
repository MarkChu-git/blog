import { expect, test } from "@playwright/test";

import { entriesOf, termsOf } from "../support/demo";
import { open } from "./interact-support";

const pages = entriesOf("pages");
const all = termsOf("series").map(({ slug }) => slug);

test.describe("the covers of the series", () => {
	for (const prefix of ["", "/zh"]) {
		test(`each card at ${prefix}/series shows its own, and so does its page`, async ({ page }) => {
			for (const slug of all) {
				await open(page, `${prefix}/series`);
				const cover = page
					.locator("[data-series-card]")
					.filter({ has: page.locator(`a[href="${prefix}/series/${slug}"]`) })
					.locator(".cover");
				const hasCover = pages.some((p) => p.slug === slug && p.cover);
				expect(await cover.count()).toBe(hasCover ? 1 : 0);
				const names = await cover.evaluateAll((found) =>
					found.map((el) => getComputedStyle(el).viewTransitionName),
				);
				expect(names).toEqual(hasCover ? [`series-cover-${slug}`] : []);
				if (hasCover) {
					await cover.scrollIntoViewIfNeeded();
					await expect
						.poll(() => cover.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
						.toBeGreaterThan(0);
				}

				await open(page, `${prefix}/series/${slug}`);
				const wide = await page
					.locator("main div:has(> img)")
					.evaluateAll((found) => found.map((el) => getComputedStyle(el).viewTransitionName));
				expect(wide.filter((name) => name.startsWith("series-cover-"))).toEqual(names);
			}
		});
	}

	test("a part is called by its own name, without that of the series", async ({ page }) => {
		for (const path of ["/series", "/series/inkstone-from-scratch"]) {
			await open(page, path);
			await expect(page.getByRole("link", { name: "Content Models", exact: true })).toHaveAttribute(
				"href",
				"/posts/inkstone-from-scratch-part-1",
			);
		}
	});
});
