import { expect, test } from "@playwright/test";

import { LOCALES, type Locale } from "../../src/i18n/locale";
import { siteConfig } from "../../src/site.config";
import { entriesOf, plain } from "../support/demo";

/** The words a page holds for a list. */
const words = (slug: string, locale: Locale) => {
	const page = entriesOf("pages", locale).find((entry) => entry.slug === slug);
	return { title: page?.title ?? "", text: plain(page?.markdown ?? "") };
};

test.describe("the words of the lists come from Pages", () => {
	for (const slug of ["notes", "series", "docs"]) {
		for (const locale of LOCALES) {
			const path = locale === "en" ? `/${slug}` : `/zh/${slug}`;
			test(`${path} shows its title and introduction, and the page leads there`, async ({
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

	test("the home page has a sentence of its own in each language", async ({ page }) => {
		for (const locale of LOCALES) {
			await page.goto(locale === "en" ? "/" : "/zh");
			await expect(page.getByRole("main")).toContainText(siteConfig.tagline[locale]);
		}
	});
});
