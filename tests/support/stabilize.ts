import type { Page } from "@playwright/test";

import { quietNeighbours } from "./neighbours";

export type Theme = "light" | "dark";
export const THEMES: readonly Theme[] = ["light", "dark"];

/** The footer carries the current year, so that a pixel or ARIA baseline would expire on its own. */
const YEAR = "2025";

/** `/posts/my-post` -> `posts-my-post`; `/` -> `home`. Used to name snapshot files. */
export function routeSlug(path: string): string {
	const slug = path.replaceAll(/^\/+|\/+$/gu, "").replaceAll("/", "-");
	return slug || "home";
}

/** Sets the theme the way the site's own toggle does (cookie) and the OS preference to match. */
export async function applyTheme(page: Page, theme: Theme): Promise<void> {
	await page
		.context()
		.addCookies([{ name: "theme", value: theme, domain: "localhost", path: "/" }]);
	await page.emulateMedia({ colorScheme: theme });
}

/**
 * Waits until the page is visually final: network idle, the article outline there (where it fits),
 * webfonts decoded and the theme toggle showing the real mode.
 */
export async function settle(page: Page, theme?: Theme): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.waitForFunction(() =>
		[...document.querySelectorAll('astro-island[client="media"]')].every(
			(island) =>
				!island.hasAttribute("ssr") || !globalThis.matchMedia("(min-width: 1100px)").matches,
		),
	);
	await page.evaluate(async () => {
		await document.fonts.ready;
	});
	if (theme) {
		await page
			.locator(
				theme === "light"
					? '[data-theme-toggle]:is([aria-label^="Theme: Light"], [aria-label^="主题：浅色"])'
					: '[data-theme-toggle]:is([aria-label^="Theme: Dark"], [aria-label^="主题：深色"])',
			)
			.waitFor({ state: "attached" });
	}
}

/** Rewrites the year in the footer to a fixed one. Safe to call more than once. */
export async function freezeVolatileText(page: Page): Promise<void> {
	await page.evaluate((year) => {
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node as Text;
			if (/©\s*\d{4}/u.test(text.data)) {
				text.data = text.data.replace(/©\s*\d{4}/u, `© ${year}`);
			}
		}
	}, YEAR);
}

/** Hides what depends on the scroll position or the blink of a caret. */
export async function hideVolatileVisuals(page: Page): Promise<void> {
	await page.addStyleTag({
		content: `
			.reading-progress { display: none !important; }
			*, *::before, *::after { caret-color: transparent !important; scroll-behavior: auto !important; }
		`,
	});
}

/** Navigate, settle and freeze: the standard way to get a page ready for a baseline. */
export async function openStable(
	page: Page,
	path: string,
	theme: Theme,
	expectedStatus = 200,
): Promise<void> {
	await applyTheme(page, theme);
	await quietNeighbours(page);
	const res = await page.goto(path);
	if (res?.status() !== expectedStatus) {
		throw new Error(`${path} answered ${res?.status() ?? "nothing"}, expected ${expectedStatus}`);
	}
	await settle(page, theme);
	await freezeVolatileText(page);
	await hideVolatileVisuals(page);
}

/**
 * Opens the command palette with the keyboard and waits until it can take input. The palette is a
 * lazy chunk: keys typed before it mounts are lost, so wait for the focused combobox.
 */
export async function openPalette(page: Page): Promise<void> {
	await page.keyboard.press("Control+k");
	const combobox = page.getByRole("combobox", { name: "Search commands" });
	await combobox.waitFor({ state: "visible" });
	await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox");
	await page.getByRole("status").filter({ hasText: "Loading" }).waitFor({ state: "detached" });
}

/** Uncaught exceptions only. Blocked-resource scenarios log "Failed to load resource" on purpose. */
export function watchUncaught(page: Page): string[] {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	return errors;
}

/** How far the document is wider than the window, in CSS px (0 means no sideways scroll). */
export function horizontalOverflow(page: Page): Promise<number> {
	return page.evaluate(() => {
		const doc = document.documentElement;
		return doc.scrollWidth - doc.clientWidth;
	});
}

/**
 * Elements poking out of the right edge of the viewport, outside any scroll container. Used to make
 * an overflow failure say WHAT overflowed.
 */
export function overflowingElements(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const limit = document.documentElement.clientWidth;
		const out: string[] = [];
		for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.right <= limit + 1) {
				continue;
			}
			let clipped = false;
			for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
				const overflowX = getComputedStyle(p).overflowX;
				if (overflowX !== "visible") {
					clipped = true;
					break;
				}
			}
			if (!clipped) {
				const cls = typeof el.className === "string" ? el.className.split(" ")[0] : "";
				out.push(
					`${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""} right=${Math.round(rect.right)}`,
				);
			}
		}
		return out.slice(0, 8);
	});
}

/** Pause inside a route handler or a test, without a `new Promise` per call site. */
export { setTimeout as sleep } from "node:timers/promises";

/** For `.catch(ignore)`: the failure is expected and irrelevant to what the test asserts. */
export function ignore(): void {
	// Intentionally empty: navigation or fulfilment may legitimately fail mid-test.
}

/** `"12.5px"` -> `12.5`. */
export function px(value: string): number {
	return Number(value.replace("px", ""));
}

/** Text of the overflow culprits, for assertion messages. */
export async function describeOverflow(page: Page): Promise<string> {
	const culprits = await overflowingElements(page);
	return culprits.join(", ");
}
