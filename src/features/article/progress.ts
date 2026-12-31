// How far somebody has read is how far they have scrolled of the whole height, and that grows under
// them: a post of another site is there and is taller than its quotation, or what was put off is
// laid out (visit.ts). The bar would jump back while nobody scrolls, so it goes there instead. While
// the height stays the same it is moved by the style sheet alone (article.css).

import { onPage, still } from "../../scripts/page";

/** `--ease-in-out` (src/styles/global.css): `--ease-out` would be a jump again. */
const TIMING = { duration: 600, easing: "cubic-bezier(0.65, 0, 0.35, 1)" };

function steady(page: HTMLElement, bar: HTMLElement, gone: AbortSignal) {
	const { documentElement: root } = document;
	/** How far down that was, and of how much, before the height changed. */
	let top = scrollY;
	let length = 0;
	let from = 0;
	let way: Animation | undefined;

	addEventListener(
		"scroll",
		() => {
			top = scrollY;
		},
		{ passive: true, signal: gone },
	);
	const measured = new ResizeObserver(() => {
		const before = length;
		// Out of the page (visit.ts) it has no height, and what it had says nothing when it is back.
		length = page.isConnected ? root.scrollHeight - root.clientHeight : 0;
		if (before <= 0 || length <= 0 || before === length || still.matches) {
			return;
		}
		const was = Math.min(top / before, 1);
		// What is seen: a post says how tall it is more than once, and the bar may be on its way.
		const done = way?.effect?.getComputedTiming().progress ?? 1;
		from += (was - from) * done;
		way?.cancel();
		// Only a beginning: without an end it goes to where scrolling has the bar by then.
		way = bar.animate([{ transform: `scaleX(${String(from)})`, offset: 0 }], TIMING);
	});
	measured.observe(page);
	gone.addEventListener("abort", () => {
		measured.disconnect();
	});
}

onPage((page, gone) => {
	const bar = page.querySelector<HTMLElement>(".reading-progress");
	// Without scroll timelines there is no bar to be seen.
	if (bar && CSS.supports("animation-timeline: scroll()")) {
		steady(page, bar, gone);
	}
});
