// The reading progress bar. The style sheet moves it by itself (article.css), but only by how much
// of the whole height is scrolled, so it goes back when the page grows under a reader. Here it goes
// by reading.ts instead, in every browser alike, also in one without scroll timelines.

import { onPage, still } from "../../scripts/page";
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
	const look = () => {
		// Another page is shown (visit.ts), and how far that one is scrolled says nothing here.
		if (!page.isConnected) {
			return;
		}
		const length = lengthNow();
		if (root.clientWidth !== width) {
			// Turned round, the text is another one: where it was says nothing.
			width = root.clientWidth;
			reading = begin();
		} else if (length !== reading.length) {
			reading = relength(reading, y, length);
		}
		y = scrollY;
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
	addEventListener("scroll", look, { passive: true, signal: gone });
	addEventListener("resize", look, { passive: true, signal: gone });
	gone.addEventListener("abort", () => {
		cancelAnimationFrame(frame);
	});
}

onPage((page, gone) => {
	const bar = page.querySelector<HTMLElement>(".reading-progress");
	if (bar) {
		measure(page, bar, gone);
	}
});
