import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { quietNeighbours } from "../support/neighbours";
import { ARTICLE } from "./helpers";

test.beforeEach(async ({ page }) => {
	await quietNeighbours(page);
});

// Only serious and critical issues fail the build; minor ones are reported.
for (const scheme of ["light", "dark"] as const) {
	for (const path of ["/", "/posts", ARTICLE, "/series", "/search"]) {
		test(`${path} has no serious accessibility violations (${scheme})`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
			const serious = results.violations.filter(
				(v) => v.impact === "serious" || v.impact === "critical",
			);
			expect(
				serious.map(
					(v) =>
						`${v.id}: ${v.help} (${v.nodes.length} nodes, e.g. ${v.nodes[0]?.target.join(" ")})`,
				),
			).toEqual([]);
		});
	}
}
