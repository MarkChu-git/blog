/* oxlint-disable unicorn/consistent-function-scoping --
   The callbacks below run inside the page, so each one has to carry its own helpers. */
import type { Page } from "@playwright/test";

export interface TapReport {
	/** Undersized, but exempt: nothing else is within reach of a 24px circle around them. */
	tooSmall: string[];
	/** Undersized AND crowded by a neighbouring target: a WCAG 2.5.8 failure. */
	crowded: string[];
}

/**
 * WCAG 2.5.8 (Target Size, Minimum): pointer targets are at least 24x24 CSS px, unless a 24px
 * circle centred on the target touches no other target (spacing), or the target is a link inside a
 * sentence (inline).
 */
export function tapTargets(page: Page): Promise<TapReport> {
	return page.evaluate(() => {
		const SELECTOR =
			'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="option"], [tabindex]:not([tabindex="-1"])';
		const visible = (el: Element) => {
			const s = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			return (
				s.visibility !== "hidden" &&
				s.display !== "none" &&
				r.width > 0 &&
				r.height > 0 &&
				!el.closest("[aria-hidden='true'], [inert]")
			);
		};
		const targets = [...document.querySelectorAll(SELECTOR)].filter(
			(el) => visible(el) && !el.matches("main[tabindex]"),
		);
		const label = (el: Element) => {
			const r = el.getBoundingClientRect();
			const name = (el.getAttribute("aria-label") ?? el.textContent).trim().slice(0, 28);
			return `${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}x${Math.round(r.height)}`;
		};
		const inline = (el: Element) => {
			if (el.tagName !== "A" || getComputedStyle(el).display !== "inline") {
				return false;
			}
			const block = el.closest("p, li, dd, dt, blockquote, td, h1, h2, h3, h4, span, div");
			return !!block && block.textContent.trim().length > el.textContent.trim().length;
		};
		const tooSmall: string[] = [];
		const crowded: string[] = [];
		for (const el of targets) {
			const r = el.getBoundingClientRect();
			if ((r.width >= 24 && r.height >= 24) || inline(el)) {
				continue;
			}
			const cx = r.left + r.width / 2;
			const cy = r.top + r.height / 2;
			const blocked = targets.some((other) => {
				if (other === el || el.contains(other) || other.contains(el)) {
					return false;
				}
				const o = other.getBoundingClientRect();
				const dx = Math.max(o.left - cx, 0, cx - o.right);
				const dy = Math.max(o.top - cy, 0, cy - o.bottom);
				return Math.hypot(dx, dy) < 12;
			});
			(blocked ? crowded : tooSmall).push(label(el));
		}
		return { tooSmall, crowded };
	});
}

/**
 * Elements whose text is cut off by their own box. Deliberate truncation with an ellipsis
 * (line-clamped excerpts, TOC labels) is a design choice with the full text one click away, so it
 * is not reported.
 */
export async function clippedText(page: Page): Promise<string[]> {
	// The lens is laid out when somebody is near: until then it has a height only for the time being.
	const lens = page.locator("[data-focus]");
	if ((await lens.count()) > 0) {
		await lens.scrollIntoViewIfNeeded();
		await page.locator("[data-focus][data-near]").waitFor();
		// Further down the masthead is drawn in, and its words with it.
		await page.evaluate(() => {
			scrollTo({ top: 0, behavior: "instant" });
		});
		await page.locator("[data-tray]:not([data-tucked], [data-flight])").waitFor();
	}
	return page.evaluate(() => {
		const out: string[] = [];
		const cuts = (value: string) => value === "hidden" || value === "clip";
		for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
			const s = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			if (r.width <= 2 || r.height <= 2 || s.display === "none" || el.tagName === "CANVAS") {
				continue;
			}
			if (!(cuts(s.overflowY) || cuts(s.overflowX)) || !el.textContent.trim()) {
				continue;
			}
			const clamp = (s as CSSStyleDeclaration & { webkitLineClamp: string }).webkitLineClamp;
			if ((clamp && clamp !== "none") || s.textOverflow === "ellipsis") {
				continue;
			}
			// Only the way that is cut: what scrolls sideways hides nothing.
			const isCut =
				(cuts(s.overflowY) && el.scrollHeight > el.clientHeight + 2) ||
				(cuts(s.overflowX) && el.scrollWidth > el.clientWidth + 2);
			if (isCut) {
				const cls = el.className.split(" ")[0] ?? "";
				out.push(
					`${el.tagName.toLowerCase()}.${cls} ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`,
				);
			}
		}
		return out;
	});
}

/** Everything the page shows as a date: text and machine-readable value of each <time>. */
export function readDates(page: Page): Promise<{ text: string; datetime: string }[]> {
	return page.$$eval("time", (ts) =>
		ts.map((t) => ({ text: t.textContent.trim(), datetime: t.getAttribute("datetime") ?? "" })),
	);
}

/** Counts calls to document.startViewTransition from now on. Read the count with viewTransitions(). */
export function spyOnViewTransitions(page: Page): Promise<void> {
	return page.evaluate(() => {
		const counter = globalThis as unknown as { __vt: number };
		counter.__vt = 0;
		const original = document.startViewTransition.bind(document);
		document.startViewTransition = ((update: () => void) => {
			counter.__vt++;
			return original(update);
		}) as typeof document.startViewTransition;
	});
}

export function viewTransitions(page: Page): Promise<number> {
	return page.evaluate(() => (globalThis as unknown as { __vt: number }).__vt);
}
