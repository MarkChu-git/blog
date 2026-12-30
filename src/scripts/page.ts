/**
 * What is between the masthead and the footer, for the scripts that do something with it. It
 * changes without the browser loading a page (visit.ts), so a script says once what it does with
 * one, and is told of every one that comes. `gone` tells it when that one will not come back: what
 * it has begun outside of it (listeners of the window, observers, a renderer) ends then.
 */
type Setup = (page: HTMLElement, gone: AbortSignal) => void;

/** For whoever wants nothing to move. */
export const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

const setups: Setup[] = [];
const ends = new WeakMap<HTMLElement, AbortController>();

/** The page that is shown. */
export const shownPage = (): HTMLElement => document.querySelector("main") ?? document.body;

function endOf(page: HTMLElement): AbortController {
	const end = ends.get(page) ?? new AbortController();
	ends.set(page, end);
	return end;
}

export function onPage(setup: Setup): void {
	setups.push(setup);
	const page = shownPage();
	setup(page, endOf(page).signal);
}

export function beginPage(page: HTMLElement): void {
	const { signal } = endOf(page);
	for (const setup of setups) {
		setup(page, signal);
	}
}

export function endPage(page: HTMLElement): void {
	ends.get(page)?.abort();
}

/** When there is nothing better to do. Safari has no word for it. */
export function whenIdle(run: () => void): void {
	if ("requestIdleCallback" in globalThis) {
		requestIdleCallback(run, { timeout: 1500 });
	} else {
		setTimeout(run, 200);
	}
}

/** Runs once, when one of them is near, or back in the page: one that is not has no size. */
export function whenNear(elements: Iterable<Element>, gone: AbortSignal, run: () => void): void {
	const near = new IntersectionObserver(
		(entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				near.disconnect();
				run();
			}
		},
		{ rootMargin: "600px" },
	);
	for (const element of elements) {
		near.observe(element);
	}
	gone.addEventListener("abort", () => {
		near.disconnect();
	});
}

/**
 * Said on the document when another page has taken the place of the last one. It is Astro's name
 * for it, because its islands listen for it to end what was theirs.
 */
export const CHANGED = "astro:after-swap";
