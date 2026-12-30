/**
 * The key you are on can be slid along the masthead's tray, like the lens of a phone's tab bar:
 * press a key and move sideways, the raised key follows the pointer without steps, and letting go
 * opens the page it is on. Far above or below the tray, or with Escape, it goes back.
 *
 * A key that is only pressed gets it at once too: the next page may be a while, and until it is
 * there nothing else says that the press was heard.
 *
 * It is the mark the server drew (`[data-mark]`). While it is held it is put where the pointer is,
 * with no transition: one that is given a new end with every move begins anew each time, and Safari
 * runs its `translate` and its `width` by two clocks, so the key trembled under the finger. Let go
 * of, it goes the rest of the way in one CSS transition (masthead.css). The keys stay links: a tap,
 * the keyboard and a page without scripts know nothing of this.
 */

import { CHANGED, still } from "../../scripts/page";
import { standMark } from "./mark";

/** Sideways, in pixels: less is a tap with an unsteady hand. */
const MEANT = 6;
/** This far above or below the tray it is let go of. */
const REACH = 90;
/** How long it takes to come to a pointer that is somewhere else, in milliseconds. */
const CATCH_UP = 180;

/** A key the mark can stand on. */
interface Stop {
	link: HTMLAnchorElement;
	middle: number;
	width: number;
	top: number;
}

interface Slide {
	stops: Stop[];
	/** Where the mark lies when nobody moves it. */
	from: Stop;
	/** From the pointer to the middle of the key that was pressed. */
	grip: number;
	near: Stop;
	/** Where the pointer wants it. */
	at: Stop;
	/** The pointer is far above or below. */
	isAway: boolean;
	/** Where it was when the pointer last leapt, and when that was. */
	leapt: { middle: number; width: number; since: number };
}

/** Not the width on the screen: a pressed key is a little smaller. */
const measure = (link: HTMLAnchorElement): Stop => {
	const { left, width, top, height } = link.getBoundingClientRect();
	return { link, middle: left + width / 2, width: link.offsetWidth, top: top + height / 2 };
};

const isCurrent = (link: HTMLAnchorElement) => link.getAttribute("aria-current") === "page";

/** A place on the way: as wide as the two keys it is between, in proportion. */
function between(stops: Stop[], x: number): Stop {
	const middle = Math.min(Math.max(x, stops[0].middle), (stops.at(-1) ?? stops[0]).middle);
	const i = Math.max(
		1,
		stops.findIndex((stop) => stop.middle >= middle),
	);
	const [a, b] = [stops[i - 1], stops[i]];
	const part = (middle - a.middle) / (b.middle - a.middle);
	return { ...(part < 0.5 ? a : b), middle, width: a.width + (b.width - a.width) * part };
}

/**
 * `first` is a press that is already under way, `last` where it has got to, and `click` what came
 * of one that is over (tray.ts fetches this when a pointer comes).
 */
export function setupSlide(
	tray: HTMLElement,
	first: PointerEvent | null,
	last: PointerEvent | null = null,
	click: MouseEvent | null = null,
) {
	const mark = tray.querySelector<HTMLElement>("[data-mark]");
	const links = [...tray.querySelectorAll<HTMLAnchorElement>("[data-stop]")];
	if (!mark || links.length < 2) {
		return;
	}
	const { dataset } = tray;
	let press: { x: number; y: number; link: HTMLAnchorElement } | null = null;
	let slide: Slide | null = null;
	/** The click that a browser makes of letting go. */
	let isJustOver = false;
	let isGoingBack = false;

	const place = (stop: Stop, from: Stop) => {
		mark.style.translate = `${stop.middle - stop.width / 2 - (from.middle - from.width / 2)}px 0`;
		mark.style.width = `${stop.width}px`;
		// Nothing is drawn on the cat.
		mark.style.setProperty("--line", stop.link === links[0] ? "0" : "1");
		for (const link of links) {
			link.toggleAttribute("data-near", link === stop.link);
		}
	};

	/** As the server drew it. */
	const reset = () => {
		standMark(tray);
	};

	const begin = (link: HTMLAnchorElement, x: number): Slide | null => {
		const isMoving = "slide" in dataset && mark.getAnimations().length > 0;
		const { left, width } = mark.getBoundingClientRect();
		reset();
		const stops = links.map(measure);
		const pressed = stops[links.indexOf(link)];
		// On two lines (a very narrow window, very large text) there is no way from key to key.
		if (stops.some(({ top }) => Math.abs(top - pressed.top) > 2)) {
			return null;
		}
		// On a page that is not in the menu nothing stands up until then.
		if (mark.hidden) {
			const key = link.closest("li") ?? link;
			key.insertBefore(mark, key.firstChild);
			mark.hidden = false;
		}
		const from = stops.find((stop) => isCurrent(stop.link)) ?? pressed;
		// Still on its way from the last press, it goes on from where it is.
		const at = isMoving ? { ...from, middle: left + width / 2, width } : from;
		place(at, from);
		mark.getBoundingClientRect(); // The transitions start from here.
		dataset.slide = "held";
		const leapt = { middle: at.middle, width: at.width, since: 0 };
		return { stops, from, grip: pressed.middle - x, near: from, at, isAway: false, leapt };
	};

	/** What is left of the way to the pointer, as a part of it: fast at first, then slower. */
	const leftOf = ({ leapt }: Slide) =>
		still.matches ? 0 : Math.max(0, 1 - (performance.now() - leapt.since) / CATCH_UP) ** 3;
	/** Always between where it was and where the pointer is now, also when that turns round. */
	const shown = (held: Slide): Stop => {
		const { at, leapt } = held;
		const left = leftOf(held);
		return {
			...at,
			middle: at.middle + (leapt.middle - at.middle) * left,
			width: at.width + (leapt.width - at.width) * left,
		};
	};
	let frame = 0;
	const draw = () => {
		cancelAnimationFrame(frame);
		if (!slide) {
			return;
		}
		place(shown(slide), slide.from);
		if (leftOf(slide) > 0) {
			frame = requestAnimationFrame(draw);
		}
	};

	const finish = (isMeant: boolean) => {
		press = null;
		if (!slide) {
			return;
		}
		const { near, from } = slide;
		slide = null;
		isJustOver = true;
		setTimeout(() => {
			isJustOver = false;
		}, 0);
		dataset.slide = "landing";
		const opens = isMeant && !isCurrent(near.link);
		isGoingBack = !opens || near.link.target === "_blank";
		place(isGoingBack ? from : near, from);
		if (isGoingBack && mark.getAnimations().length === 0) {
			reset();
		}
		if (opens) {
			near.link.click();
		}
	};

	const take = (e: PointerEvent) => {
		const link = (e.target as Element).closest<HTMLAnchorElement>("[data-stop]");
		const isPlain = e.isPrimary && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey;
		// The first touch on a drawn-in tray only opens it.
		press = link && isPlain && !("tucked" in dataset) ? { x: e.clientX, y: e.clientY, link } : null;
	};
	const move = (e: PointerEvent) => {
		if (!press) {
			return;
		}
		const isFirst = !slide;
		if (!slide) {
			const across = Math.abs(e.clientX - press.x);
			if (across < MEANT || across < Math.abs(e.clientY - press.y)) {
				return;
			}
			delete dataset.flight; // It may still be opening; now it is open.
			slide = begin(press.link, press.x);
			if (!slide) {
				press = null;
				return;
			}
			tray.setPointerCapture(e.pointerId);
		}
		const { stops, from, grip } = slide;
		const isAway = Math.abs(e.clientY - from.top) > REACH;
		const at = isAway ? from : between(stops, e.clientX + grip);
		// Where the pointer goes on it is followed at once; where it leaps the key comes after it.
		if (isFirst || isAway !== slide.isAway) {
			const { middle, width } = shown(slide);
			slide.leapt = { middle, width, since: performance.now() };
		}
		Object.assign(slide, { at, isAway, near: stops[links.indexOf(at.link)] });
		draw();
	};
	tray.addEventListener("pointerdown", take);
	tray.addEventListener("pointermove", move);
	if (first) {
		take(first);
	}
	if (last) {
		move(last);
	}
	tray.addEventListener("pointerup", () => {
		finish(true);
	});
	tray.addEventListener("pointercancel", () => {
		finish(false);
	});
	document.addEventListener("keydown", (e) => {
		if (slide && e.key === "Escape") {
			finish(false);
		}
	});
	tray.addEventListener(
		"click",
		(e) => {
			if (isJustOver && e.isTrusted) {
				e.preventDefault();
				e.stopPropagation();
			}
		},
		{ capture: true },
	);
	/** The next page is on its way: its key stands up already. */
	const raise = (e: MouseEvent) => {
		const link = (e.target as Element).closest<HTMLAnchorElement>("[data-stop]");
		const isElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
		// The click of `finish`: there the key is on its way already.
		if (isJustOver || !link || isElsewhere || isCurrent(link)) {
			return;
		}
		const begun = begin(link, 0);
		if (begun) {
			dataset.slide = "landing";
			isGoingBack = false;
			place(begun.stops[links.indexOf(link)], begun.from);
		}
	};
	tray.addEventListener("click", raise);
	if (click) {
		raise(click);
	}
	// A finger that rests on a link asks for its menu.
	tray.addEventListener("contextmenu", (e) => {
		if (press && e.pointerType === "touch") {
			e.preventDefault();
		}
	});
	mark.addEventListener("transitionend", () => {
		// Until the page is there it waits on the key that was pressed.
		const isThere = isGoingBack || links.some((link) => "near" in link.dataset && isCurrent(link));
		if (dataset.slide === "landing" && isThere && mark.getAnimations().length === 0) {
			reset();
		}
	});
	document.addEventListener(CHANGED, () => {
		isGoingBack = false;
		press = null;
		slide = null;
	});
	// Back again, on a page the browser kept as it was left.
	window.addEventListener("pageshow", (e) => {
		if (e.persisted) {
			reset();
		}
	});
}
