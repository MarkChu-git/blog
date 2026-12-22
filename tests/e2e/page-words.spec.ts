import { expect, test } from "@playwright/test";

import { LOCALES, type Locale } from "../../src/i18n/locale";
import { seed } from "../schema/support/seed";
import { seedIn } from "../support/seed-locale";

/** The words an entry of Pages holds for a list, as the seed has them. */
const words = (slug: string, locale: Locale = "en") => {
	const entry = seedIn(seed, locale).content?.pages.find((e) => e.slug === slug);
	const content = (entry?.data.content ?? []) as { children: { text: string }[] }[];
	return {
		title: entry?.data.title as string,
		text: content.flatMap((b) => b.children.map((c) => c.text)).join(""),
	};
};

test.describe("the words of the lists come from Pages", () => {
	for (const slug of ["posts", "notes", "series", "docs"]) {
		for (const locale of LOCALES) {
			const path = locale === "en" ? `/${slug}` : `/zh/${slug}`;
			test(`${path} shows its title and introduction, and its entry leads there`, async ({
				page,
			}) => {
				await page.goto(locale === "en" ? `/pages/${slug}` : `/zh/pages/${slug}`);
				await expect(page).toHaveURL(new RegExp(`${path}$`, "u"));
				const { title, text } = words(slug, locale);
				await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
				if (text) {
					await expect(page.getByRole("main")).toContainText(text);
					await expect(page.locator("meta[name=description]")).toHaveAttribute("content", text);
				}
			});
		}
	}

	test("the Chinese home page says its own sentence", async ({ page }) => {
		await page.goto("/zh/pages/home");
		await expect(page).toHaveURL(/\/zh$/u);
		await expect(page.getByRole("main")).toContainText(words("home", "zh").text);
	});
});
