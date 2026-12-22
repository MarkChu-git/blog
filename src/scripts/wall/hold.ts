/**
 * A finger on the wall moves the light, and a finger on a phone also scrolls the page. Which of the
 * two is meant shows at the start: a flick goes on scrolling, a finger that rests for a moment or
 * sets out sideways has taken the light, and the page stays where it is until it lets go. Locking
 * the wall altogether would be simpler, but it is as wide as a phone: nobody would get past it.
 *
 * `preventScroll` of @use-gesture does the same, for 7 KB against 0.3: more than all the scripts of
 * a page together. The rest of it would have no work here.
 */

/** How long a finger rests before it has taken hold, in milliseconds. */
export const REST = 120;
/** A resting finger trembles by this much, in pixels. */
export const TREMBLE = 8;

/** Whose the finger is: nobody knows yet, the light's, or the page's. */
export type Owner = "open" | "light" | "page";

/** Where a finger is, and when, by the clock of the events: a busy page hears of them late. */
export interface Spot {
	x: number;
	y: number;
	time: number;
}

/** Decides once, and stays with it. `tests/model/hold.tla.ts` checks every way through it. */
export function decide(owner: Owner, from: Spot, to: Spot): Owner {
	const across = Math.abs(to.x - from.x);
	const down = Math.abs(to.y - from.y);
	if (owner !== "open") {
		return owner;
	}
	if (to.time - from.time >= REST || (across > down && across > TREMBLE / 2)) {
		return "light";
	}
	return down > TREMBLE ? "page" : "open";
}

const spot = ({ touches: [{ clientX: x, clientY: y }], timeStamp: time }: TouchEvent): Spot => ({
	x,
	y,
	time,
});

export function holdStill(area: HTMLElement) {
	let start: Spot = { x: 0, y: 0, time: 0 };
	let owner: Owner = "page";

	area.addEventListener(
		"touchstart",
		(event) => {
			start = spot(event);
			// Two fingers are there to zoom.
			owner = event.touches.length === 1 ? "open" : "page";
		},
		{ passive: true },
	);
	area.addEventListener(
		"touchmove",
		(event) => {
			owner = decide(owner, start, spot(event));
			// Once the page is scrolling it cannot be stopped, and the event says so.
			if (owner === "light" && event.cancelable) {
				event.preventDefault();
			}
		},
		{ passive: false },
	);
}
