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

export function holdStill(area: HTMLElement) {
	let start: { x: number; y: number; time: number } | null = null;
	let isHeld = false;

	area.addEventListener(
		"touchstart",
		({ touches, timeStamp: time }) => {
			isHeld = false;
			// Two fingers are there to zoom.
			start = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY, time } : null;
		},
		{ passive: true },
	);
	area.addEventListener(
		"touchmove",
		(event) => {
			if (start && !isHeld) {
				const [{ clientX, clientY }] = event.touches;
				const across = Math.abs(clientX - start.x);
				const down = Math.abs(clientY - start.y);
				// By the clock of the events: a busy page hears of them late.
				if (event.timeStamp - start.time >= REST || (across > down && across > TREMBLE / 2)) {
					isHeld = true;
				} else if (down > TREMBLE) {
					start = null; // the page's
				}
			}
			// Once the page is scrolling it cannot be stopped, and the event says so.
			if (isHeld && event.cancelable) {
				event.preventDefault();
			}
		},
		{ passive: false },
	);
}
