import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { quietNeighbours } from "../support/neighbours";
import { CHECKED_ROUTES } from "./routes";

test.beforeEach(async ({ page }) => {
	await quietNeighbours(page);
});

// Serious and critical WCAG 2 A/AA violations fail, in both colour schemes, on every kind of page.
for (const path of CHECKED_ROUTES) {
	test.describe(path, () => {
		for (const scheme of ["light", "dark"] as const) {
			test(`has no serious accessibility violations (${scheme})`, async ({ page }) => {
				await page.emulateMedia({ colorScheme: scheme });
				await page.goto(path);
				await page.waitForLoadState("networkidle");
				const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
				const serious = results.violations.filter(
					(v) => v.impact === "serious" || v.impact === "critical",
				);
				expect(
					serious.map((v) => `${v.id}: ${v.help} (e.g. ${v.nodes[0]?.target.join(" ")})`),
				).toEqual([]);
			});
		}

		test("the first Tab stop is visible and shows a focus indicator", async ({ page }) => {
			await page.goto(path);
			await page.keyboard.press("Tab");
			const focus = await page.evaluate(() => {
				const el = document.activeElement;
				if (!el || el === document.body) {
					return null;
				}
				const rect = el.getBoundingClientRect();
				const style = getComputedStyle(el);
				return {
					tag: el.tagName,
					visible: rect.width > 0 && rect.height > 0,
					outline:
						style.outlineStyle !== "none" && Number(style.outlineWidth.replace(/px$/u, "")) > 0,
					shadow: style.boxShadow !== "none",
				};
			});
			expect(focus).not.toBeNull();
			expect(focus?.visible).toBe(true);
			expect(Boolean(focus?.outline) || Boolean(focus?.shadow)).toBe(true);
		});

		test("works with reduced motion: no running animations on load", async ({ page }) => {
			await page.emulateMedia({ reducedMotion: "reduce" });
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			await page.waitForTimeout(300);
			const running = await page.evaluate(
				() =>
					document
						.getAnimations()
						.filter(
							(a) =>
								a.playState === "running" &&
								(a.effect?.getComputedTiming().iterations ?? 1) === Infinity,
						).length,
			);
			expect(running).toBe(0);
		});
	});
}
