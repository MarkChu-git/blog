import type { Page } from "@playwright/test";

import { pageStrings } from "../../src/i18n/page";
import { siteConfig } from "../../src/site.config";
import { plain, published, type DemoEntry } from "../support/demo";

export interface Article {
	slug: string;
	path: string;
	title: string;
	/** H2/h3 text in document order, exactly what the table of contents must list. */
	headings: { level: 2 | 3; label: string }[];
	hasCode: boolean;
	tags: string[];
}

/** The code blocks of a text, in document order. Inkstone makes two spaces of a tab in Markdown. */
const codesOf = ({ markdown }: DemoEntry) =>
	[...markdown.matchAll(/^```[^\n]*\n(.*?)\n```$/gmsu)].map(([, code]) =>
		code.replaceAll("\t", "  "),
	);

/** Every published post, with the headings its text gives it. */
export const POSTS: Article[] = published("posts").map((entry) => ({
	slug: entry.slug,
	path: `/posts/${entry.slug}`,
	title: entry.title,
	headings: [
		...entry.markdown.replaceAll(/^```.*?^```$/gmsu, "").matchAll(/^(#{2,3}) (.+)$/gmu),
	].map(([, marks, label]) => ({ level: marks.length === 2 ? 2 : 3, label: plain(label) })),
	hasCode: codesOf(entry).length > 0,
	tags: entry.tags,
}));

/** Posts whose body has at least one heading (so a table of contents exists). */
export const POSTS_WITH_TOC = POSTS.filter((p) => p.headings.length > 0);

export interface CodePage {
	path: string;
	title: string;
	/** Source of each code block, in document order. */
	codes: string[];
}

/** Every published entry that contains a code block, wherever it is rendered. */
export const CODE_PAGES: CodePage[] = [
	...published("posts").map((entry) => ({ entry, path: `/posts/${entry.slug}` })),
	...published("docs").map((entry) => ({ entry, path: `/docs/${entry.slug}` })),
	// Notes have no page of their own; they are rendered inline on the notes index.
	...published("notes").map((entry) => ({ entry, path: "/notes" })),
].flatMap(({ entry, path }) => {
	const codes = codesOf(entry);
	return codes.length > 0 ? [{ path, title: entry.title || entry.slug, codes }] : [];
});

export interface DemoCallout {
	path: string;
	variant: string;
	title?: string;
	body: string;
}

/** Every callout in the demo texts, with the page it appears on. */
export const CALLOUTS: DemoCallout[] = (["posts", "docs"] as const).flatMap((folder) =>
	published(folder).flatMap(({ slug, markdown }) =>
		[...markdown.matchAll(/^> \[!(\w+)\] ?(.*)\n((?:>.*\n?)+)/gmu)].map(
			([, variant, title, body]) => ({
				path: `/${folder}/${slug}`,
				variant: variant.toLowerCase(),
				title: title || undefined,
				body: plain(body),
			}),
		),
	),
);

/** The menu, as the site is configured. */
export const MENU: { label: string; url: string }[] = siteConfig.menu.map((url) => ({
	label: pageStrings.en.menu[url] ?? url,
	url,
}));

/**
 * Wait until everything that makes the page work is there: the small scripts, which run before the
 * page counts as loaded, and the one island, the article outline, in a window wide enough for it.
 */
export async function hydrated(page: Page): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.waitForFunction(() =>
		[...document.querySelectorAll('astro-island[client="media"]')].every(
			(island) =>
				!island.hasAttribute("ssr") || !globalThis.matchMedia("(min-width: 1100px)").matches,
		),
	);
}

/** Navigate and wait for the page to work. */
export async function open(page: Page, path: string): Promise<void> {
	await page.goto(path);
	await hydrated(page);
}

const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** Relative luminance (0..1) of a CSS `rgb()`/`rgba()`/`color(srgb …)` string. */
export function luminance(css: string): number {
	const nums = css.match(/-?\d*\.?\d+/gu)?.map(Number) ?? [];
	const scale = css.startsWith("color(") ? 1 : 255;
	const [r = 0, g = 0, b = 0] = nums.map((n) => n / scale);
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Runs in the page: headless browsers draw in software, and this hides it. */
export function pretendGraphicsCard() {
	const RENDERER = 0x92_46;
	for (const [target, name] of [
		[HTMLCanvasElement.prototype, "getContext"],
		[WebGL2RenderingContext.prototype, "getParameter"],
	] as const) {
		const real = Reflect.get(target, name) as (...args: unknown[]) => unknown;
		Reflect.set(target, name, function replaced(this: unknown, first: unknown, options?: object) {
			return first === RENDERER
				? "A graphics card"
				: Reflect.apply(real, this, [
						first,
						options && { ...options, failIfMajorPerformanceCaveat: false },
					]);
		});
	}
}
