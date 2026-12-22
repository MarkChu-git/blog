import { expect, test } from "@playwright/test";

import { allEntries } from "../schema/support/seed";
import { open } from "./interact-support";

const covers = allEntries()
	.filter((e) => e.collection === "series_covers")
	.map((e) => e.entry.slug);

test.describe("the covers of the series", () => {
	for (const prefix of ["", "/zh"]) {
		test(`each card at ${prefix}/series shows its own, and so does its page`, async ({ page }) => {
			for (const slug of covers) {
				await open(page, `${prefix}/series`);
				const cover = page
					.locator("[data-series-card]")
					.filter({ has: page.locator(`a[href="${prefix}/series/${slug}"]`) })
					.locator(".cover");
				// Seeding fetches the pictures from the network, and leaves out what does not arrive.
				const count = await cover.count();
				const names = await cover.evaluateAll((all) =>
					all.map((el) => getComputedStyle(el).viewTransitionName),
				);
				expect(names).toEqual(count === 0 ? [] : [`series-cover-${slug}`]);
				if (count > 0) {
					await cover.scrollIntoViewIfNeeded();
					await expect
						.poll(() => cover.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
						.toBeGreaterThan(0);
				}

				await open(page, `${prefix}/series/${slug}`);
				const wide = await page
					.locator("main div:has(> img)")
					.evaluateAll((all) => all.map((el) => getComputedStyle(el).viewTransitionName));
				expect(wide.filter((name) => name.startsWith("series-cover-"))).toEqual(names);
			}
		});
	}

	test("a part is called by its own name, without that of the series", async ({ page }) => {
		for (const path of ["/series", "/series/emdash-from-scratch"]) {
			await open(page, path);
			await expect(page.getByRole("link", { name: "Content Models", exact: true })).toHaveAttribute(
				"href",
				"/posts/emdash-from-scratch-part-1",
			);
		}
	});
});
