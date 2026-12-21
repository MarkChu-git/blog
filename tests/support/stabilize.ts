import type { Page } from "@playwright/test";

export type Theme = "light" | "dark";

/**
 * The site stamps every entry with the moment the database was seeded, and the footer carries the
 * current year. Both would make a pixel or ARIA baseline expire on its own, so they are rewritten
 * to fixed values (same shape, so layout is unchanged) before anything is captured.
 */
export const FIXED = {
	long: "June 15, 2025",
	short: "2025-06-15",
	year: "2025",
	month: "June",
	day: "15",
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
 * Waits until the page is visually final: network idle, eager islands hydrated, webfonts decoded
 * and the theme toggle showing the real mode.
 */
export async function settle(page: Page, theme?: Theme): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.waitForFunction(
		() =>
			document.querySelectorAll(
				'astro-island[ssr][client="load"], astro-island[ssr][client="idle"]',
			).length === 0,
	);
	await page.evaluate(async () => {
		await document.fonts.ready;
	});
	if (theme) {
		await page
			.locator(`button[aria-label^="Theme: ${theme === "light" ? "Light" : "Dark"}"]`)
			.waitFor({ state: "attached" });
	}
}

/** Rewrites seed-time dates and the footer year to fixed text. Safe to call more than once. */
export async function freezeVolatileText(page: Page): Promise<void> {
	await page.evaluate((fixed) => {
		const months =
			"January|February|March|April|May|June|July|August|September|October|November|December";
		const long = new RegExp(String.raw`\b(?:${months}) \d{1,2}, \d{4}\b`, "gu");
		const short = /\b\d{4}-\d{2}-\d{2}\b/gu;
		const copyright = /©\s*\d{4}/gu;
		const archive = location.pathname === "/archive";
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
				.replaceAll(copyright, `© ${fixed.year}`);
			if (archive) {
				const trimmed = text.trim();
				if (/^\d{4}$/u.test(trimmed)) {
					text = fixed.year;
				} else if (new RegExp(`^(?:${months})$`, "u").test(trimmed)) {
					text = fixed.month;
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

/** Hides the one thing that is non-deterministic by design: the WebGL aurora backdrop. */
export async function hideVolatileVisuals(page: Page): Promise<void> {
	await page.addStyleTag({
		content: `
			canvas { visibility: hidden !important; }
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
