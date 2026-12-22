import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import { seedIn } from "../support/seed-locale";

interface PortableTextNode {
	_type: string;
	style?: string;
	children?: { text?: string }[];
	code?: string;
	variant?: string;
	title?: string;
	body?: string;
}

interface SeedEntry {
	slug: string;
	status?: string;
	data: { title?: string; content?: PortableTextNode[] };
	taxonomies?: Record<string, string[]>;
}

interface Seed {
	content: Record<string, SeedEntry[] | undefined>;
	menus: { name: string; items: { label: string; url: string }[] }[];
}

const seed = seedIn(JSON.parse(readFileSync("seed/seed.json", "utf8")) as Seed);

const text = (node: PortableTextNode) => (node.children ?? []).map((c) => c.text ?? "").join("");

export interface Article {
	slug: string;
	path: string;
	title: string;
	/** H2/h3 text in document order, exactly what the table of contents must list. */
	headings: { level: 2 | 3; label: string }[];
	hasCode: boolean;
	tags: string[];
}

const published = (collection: string) =>
	(seed.content[collection] ?? []).filter((e) => e.status !== "draft");

/** Every published post, with the headings the seed gives it. */
export const POSTS: Article[] = published("posts").map((e) => ({
	slug: e.slug,
	path: `/posts/${e.slug}`,
	title: e.data.title ?? e.slug,
	headings: (e.data.content ?? []).flatMap((n) =>
		n._type === "block" && (n.style === "h2" || n.style === "h3")
			? [{ level: n.style === "h2" ? (2 as const) : (3 as const), label: text(n) }]
			: [],
	),
	hasCode: (e.data.content ?? []).some((n) => n._type === "code"),
	tags: e.taxonomies?.tag ?? [],
}));

/** Posts whose body has at least one heading (so a table of contents exists). */
export const POSTS_WITH_TOC = POSTS.filter((p) => p.headings.length > 0);

export interface CodePage {
	path: string;
	title: string;
	/** Source of each code block, in document order. */
	codes: string[];
}

const codesOf = (content: PortableTextNode[] | undefined) =>
	(content ?? []).flatMap((n) => (n._type === "code" && n.code ? [n.code] : []));

/** Every published entry that contains a code block, wherever it is rendered. */
export const CODE_PAGES: CodePage[] = [
	...published("posts").map((e) => ({ e, path: `/posts/${e.slug}` })),
	...published("docs").map((e) => ({ e, path: `/docs/${e.slug}` })),
	// Notes have no page of their own; they are rendered inline on the notes index.
	...published("notes").map((e) => ({ e, path: "/notes" })),
].flatMap(({ e, path }) => {
	const codes = codesOf(e.data.content);
	return codes.length > 0 ? [{ path, title: e.data.title ?? e.slug, codes }] : [];
});

export interface CalloutSeed {
	path: string;
	variant: string;
	title?: string;
	body: string;
}

/** Every callout in the seed, with the page it appears on. */
export const CALLOUTS: CalloutSeed[] = [
	...POSTS.map((p) => ({ path: p.path, slug: p.slug, coll: "posts" })),
	...published("docs").map((e) => ({ path: `/docs/${e.slug}`, slug: e.slug, coll: "docs" })),
].flatMap(({ path, slug, coll }) => {
	const entry = (seed.content[coll] ?? []).find((e) => e.slug === slug);
	return (entry?.data.content ?? []).flatMap((n) =>
		n._type === "callout" && n.variant && n.body
			? [{ path, variant: n.variant, title: n.title, body: n.body }]
			: [],
	);
});

/** The primary menu, as seeded. */
export const MENU: { label: string; url: string }[] =
	seed.menus.find((m) => m.name === "primary")?.items ?? [];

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
