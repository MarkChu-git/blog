import type { Page } from "@playwright/test";

export type Theme = "light" | "dark";
export const THEMES: readonly Theme[] = ["light", "dark"];

/**
 * The site stamps every entry with the moment the database was seeded, and the footer carries the
 * current year. Both would make a pixel or ARIA baseline expire on its own, so they are rewritten
 * to fixed values (same shape, so layout is unchanged) before anything is captured.
 */
export const FIXED = {
	long: "June 15, 2025",
	short: "Jun 15, 2025",
	year: "2025",
	month: "June",
	day: "15",
	chinese: "2025年6月15日",
	chineseMonth: "六月",
} as const;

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

/** Rewrites seed-time dates and the footer year to fixed text. Safe to call more than once. */
export async function freezeVolatileText(page: Page): Promise<void> {
	await page.evaluate((fixed) => {
		const months =
			"January|February|March|April|May|June|July|August|September|October|November|December";
		const long = new RegExp(String.raw`\b(?:${months}) \d{1,2}, \d{4}\b`, "gu");
		const short = new RegExp(
			String.raw`\b(?:${months.replaceAll(/([A-Z][a-z]{2})[a-z]*/gu, "$1")}) \d{1,2}, \d{4}\b`,
			"gu",
		);
		const chinese = /\d{4}年\d{1,2}月\d{1,2}日/gu;
		const copyright = /©\s*\d{4}/gu;
		const archive = /^(?:\/zh)?\/archive$/u.test(location.pathname);
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		const nodes: Text[] = [];
		for (let n = walker.nextNode(); n; n = walker.nextNode()) {
			const parent = n.parentElement;
			if (parent && !["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) {
				nodes.push(n as Text);
			}
		}
		for (const node of nodes) {
			let text = node.data
				.replaceAll(long, fixed.long)
				.replaceAll(short, fixed.short)
				.replaceAll(chinese, fixed.chinese)
				.replaceAll(copyright, `© ${fixed.year}`);
			if (archive) {
				const trimmed = text.trim();
				if (/^\d{4}$/u.test(trimmed)) {
					text = fixed.year;
				} else if (new RegExp(`^(?:${months})$`, "u").test(trimmed)) {
					text = fixed.month;
				} else if (/^[一二三四五六七八九十]{1,2}月$/u.test(trimmed)) {
					text = fixed.chineseMonth;
				} else if (/^\d{1,2}$/u.test(trimmed)) {
					text = fixed.day;
				}
			}
			if (text !== node.data) {
				node.data = text;
			}
		}
	}, FIXED);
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
