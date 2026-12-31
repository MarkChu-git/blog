// The reading progress bar. The style sheet moves it by itself (article.css), but only by how much
// of the whole height is scrolled, so it goes back when the page grows under a reader. Here it goes
// by reading.ts instead, in every browser alike, also in one without scroll timelines.

import { CHANGED, onPage, still } from "../../scripts/page";
import { relength, shareAt, type Reading } from "./reading";

/** How long the bar takes for most of its way (ms): a finger's scrolling comes in steps. */
const FOLLOWS = 60;
/** Nobody sees less than this: a third of a pixel on a phone. */
const NEAR = 0.0008;

function measure(page: HTMLElement, bar: HTMLElement, gone: AbortSignal) {
	const { documentElement: root } = document;
	// Not `clientHeight`: on a phone that does not know of the browser's own bars.
	const lengthNow = () => root.scrollHeight - innerHeight;
	const begin = (): Reading => ({ y: 0, share: 0, length: lengthNow() });
	let reading = begin();
	let width = root.clientWidth;
	let height = root.scrollHeight;
	let y = scrollY;
	let shown = shareAt(reading, y);
	let aim = shown;
	let frame = 0;
	let since = 0;

	const put = (share: number) => {
		shown = share;
		bar.style.transform = `scaleX(${share.toFixed(5)})`;
	};
	const follow = (now: number) => {
		// The first frame may have begun before the scroll it answers: that is no time to go back.
		const left = (aim - shown) * Math.exp(Math.min(since - now, 0) / FOLLOWS);
		since = now;
		const isThere = Math.abs(left) < NEAR;
		put(isThere ? aim : aim - left);
		frame = isThere ? 0 : requestAnimationFrame(follow);
	};
	// The page was put where it is, by going back or by a link to a heading: nobody has scrolled.
	const placed = () => {
		if (!page.isConnected) {
			return;
		}
		cancelAnimationFrame(frame);
		frame = 0;
		width = root.clientWidth;
		height = root.scrollHeight;
		reading = begin();
		y = scrollY;
		aim = shareAt(reading, y);
		put(aim);
	};
	const remeasure = () => {
		const length = lengthNow();
		const at = scrollY;
		if (root.clientWidth !== width) {
			// Turned round, the text is another one: where it was says nothing.
			width = root.clientWidth;
			reading = begin();
		} else if (root.scrollHeight !== height) {
			// How much of the way here was the browser's cannot be told, so none of it is reading.
			reading = relength(reading, y, length, at);
		} else if (length !== reading.length) {
			reading = relength(reading, y, length);
		}
		height = root.scrollHeight;
		y = at;
	};
	const look = () => {
		// Another page is shown (visit.ts), and how far that one is scrolled says nothing here.
		if (!page.isConnected) {
			return;
		}
		remeasure();
		aim = shareAt(reading, y);
		if (still.matches) {
			put(aim);
		} else if (!frame) {
			since = performance.now();
			frame = requestAnimationFrame(follow);
		}
	};

	bar.style.animation = "none";
	bar.style.willChange = "transform";
	put(shown);
	document.addEventListener(CHANGED, placed, { signal: gone });
	addEventListener("scroll", look, { passive: true, signal: gone });
	addEventListener("resize", look, { passive: true, signal: gone });
	// Something in the text has another height. That moves nothing, but the next scroll starts there.
	const grown = new ResizeObserver(() => {
		if (page.isConnected) {
			remeasure();
		}
	});
	grown.observe(page);
	gone.addEventListener("abort", () => {
		grown.disconnect();
		cancelAnimationFrame(frame);
	});
}

onPage((page, gone) => {
	const bar = page.querySelector<HTMLElement>(".reading-progress");
	if (bar) {
		measure(page, bar, gone);
	}
});
