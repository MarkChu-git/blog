/**
 * Which way somebody is going on a page: on, or back. A scroll counts once it has gone far enough
 * in one direction, however many events that takes. `tests/model/way.tla.ts` checks every way
 * through it.
 */

/** How far a scroll has to go in one direction before it counts as meant. */
export const MEANT = 24;
/** Above this line nobody is reading on. */
export const TOP = 160;

export interface Way {
	/** Reading on, away from the top. */
	isAway: boolean;
	/** Where the scroll last went the way that would change nothing: from there it is measured. */
	turned: number;
	/** Where the page was at the last scroll. */
	last: number;
}

export function follow({ isAway, turned, last }: Way, y: number): Way {
	const from = (isAway ? y > last : y < last) ? y : turned;
	return y < TOP || Math.abs(y - from) > MEANT
		? { isAway: y >= TOP && y > from, turned: y, last: y }
		: { isAway, turned: from, last: y };
}
