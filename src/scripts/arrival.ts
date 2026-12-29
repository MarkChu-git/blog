/**
 * A page arrives with a view transition (global.css, "Page transitions"). While it runs the browser
 * shows pictures of the page, and nothing under them can be pressed.
 */

/** What still moves of the change from one page, or one theme, to the next. */
export const passing = (): Animation[] =>
	document
		.getAnimations()
		.filter(({ effect }) =>
			(effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"),
		);

/** Two frames on: what was begun now has begun, and what was ended is gone. */
export function soon(run: () => void): void {
	requestAnimationFrame(() => {
		requestAnimationFrame(run);
	});
}
