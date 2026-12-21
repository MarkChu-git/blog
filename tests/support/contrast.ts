/* oxlint-disable unicorn/consistent-function-scoping, complexity, typescript/no-non-null-assertion --
   The callbacks below run inside the page, so each one has to carry its own helpers. */
import type { Page } from "@playwright/test";

export interface ContrastIssue {
	selector: string;
	text: string;
	ratio: number;
	required: number;
}

/**
 * WCAG contrast of every visible text-bearing element against its effective background, computed
 * from real computed styles (so `light-dark()`, `color-mix()` and media-query overrides count).
 * `strictSelector` elements are held to `strictRatio` instead of the AA minimum.
 */
export function contrastIssues(
	page: Page,
	options: { strictSelector?: string; strictRatio?: number; limit?: number } = {},
): Promise<ContrastIssue[]> {
	return page.evaluate(
		({ strictSelector, strictRatio, limit }) => {
			const canvas = document.createElement("canvas");
			canvas.width = 1;
			canvas.height = 1;
			const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
			const parse = (css: string): [number, number, number, number] => {
				ctx.clearRect(0, 0, 1, 1);
				ctx.fillStyle = "#000";
				ctx.fillStyle = css;
				ctx.fillRect(0, 0, 1, 1);
				const d = ctx.getImageData(0, 0, 1, 1).data;
				return [d[0], d[1], d[2], d[3] / 255];
			};
			const channel = (c: number) => {
				const v = c / 255;
				return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
			};
			const lum = ([r, g, b]: number[]) =>
				0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
			const dark = matchMedia("(prefers-color-scheme: dark)").matches;
			const scheme = getComputedStyle(document.documentElement).colorScheme.trim();
			const paperIsDark = scheme === "dark" || (!["light"].includes(scheme) && dark);
			const base: [number, number, number] = paperIsDark ? [18, 18, 18] : [255, 255, 255];
			const background = (el: Element): [number, number, number] => {
				const layers: [number, number, number, number][] = [];
				for (let e: Element | null = el; e; e = e.parentElement) {
					const c = parse(getComputedStyle(e).backgroundColor);
					if (c[3] > 0) {
						layers.push(c);
						if (c[3] >= 0.99) {
							break;
						}
					}
				}
				let out = [...base] as [number, number, number];
				for (const [r, g, b, a] of layers.toReversed()) {
					out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
				}
				return out;
			};
			const issues: ContrastIssue[] = [];
			const seen = new Set<Element>();
			const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			for (let n = walker.nextNode(); n && issues.length < limit; n = walker.nextNode()) {
				const el = n.parentElement;
				const content = (n.textContent ?? "").trim();
				if (!el || seen.has(el) || !content) {
					continue;
				}
				seen.add(el);
				if (["SCRIPT", "STYLE", "NOSCRIPT", "CANVAS"].includes(el.tagName)) {
					continue;
				}
				const style = getComputedStyle(el);
				const rect = el.getBoundingClientRect();
				const hidden =
					style.visibility === "hidden" ||
					style.display === "none" ||
					rect.width < 2 ||
					rect.height < 2 ||
					Boolean(el.closest("[aria-hidden='true'], [inert]")) ||
					Number(style.opacity) === 0;
				if (hidden) {
					continue;
				}
				const fg = parse(style.color);
				const bg = background(el);
				const blended = [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));
				const l1 = lum(blended);
				const l2 = lum(bg);
				const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
				const size = Number(style.fontSize.replace("px", ""));
				const bold = Number(style.fontWeight) >= 700;
				const large = size >= 24 || (bold && size >= 18.66);
				const aa = large ? 3 : 4.5;
				const strict = strictSelector && el.matches(strictSelector) ? strictRatio : 0;
				const required = Math.max(aa, strict);
				if (ratio < required) {
					const cls = typeof el.className === "string" ? (el.className.split(" ")[0] ?? "") : "";
					issues.push({
						selector: `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`,
						text: content.slice(0, 40),
						ratio: Math.round(ratio * 100) / 100,
						required,
					});
				}
			}
			return issues;
		},
		{
			strictSelector: options.strictSelector ?? "",
			strictRatio: options.strictRatio ?? 7,
			limit: options.limit ?? 12,
		},
	);
}

/**
 * Perceived brightness (0 dark .. 255 light) of an element's resolved colour. `property` is a CSS
 * colour property such as `color` or `backgroundColor`. Resolves any CSS colour syntax.
 */
export function brightness(
	page: Page,
	selector: string,
	property: "color" | "backgroundColor",
): Promise<number> {
	return page.evaluate(
		({ selector: sel, property: prop }) => {
			const el = document.querySelector(sel);
			if (!el) {
				throw new Error(`no element matches ${sel}`);
			}
			const canvas = document.createElement("canvas");
			canvas.width = 1;
			canvas.height = 1;
			const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
			ctx.fillStyle = getComputedStyle(el)[prop];
			ctx.fillRect(0, 0, 1, 1);
			const d = ctx.getImageData(0, 0, 1, 1).data;
			return 0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2];
		},
		{ selector, property },
	);
}
