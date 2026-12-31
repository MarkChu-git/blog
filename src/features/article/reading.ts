/**
 * How far somebody is with a text that changes its length while they read: a post of another site
 * comes, or the bars of a phone's browser fold away. Of the whole length they would be further back
 * at once, with nobody scrolling. So they stay where they are, and what is left is shared out over
 * the way that is left: the bar moves only with the page, and never against it.
 */

export interface Reading {
	/** Where the page was when its length last changed. */
	y: number;
	/** How far they were there, from 0 to 1. */
	share: number;
	/** How far down the page goes. */
	length: number;
}

export function shareAt({ y: from, share, length }: Reading, y: number): number {
	// Safari goes past both ends and comes back.
	if (y <= 0) {
		return 0;
	}
	if (y >= length) {
		return 1;
	}
	return y < from ? (share * y) / from : share + ((1 - share) * (y - from)) / (length - from);
}

/**
 * The same reader in a page that has another length now. When something grows above them, the
 * browser may move the page along, so that they still see the same lines: then that place (`to`)
 * has another number, and they are no further. But whoever is at an end, of the page as it was or
 * as it is, is measured anew: a full bar with more to read would say what is not so.
 */
export function relength(reading: Reading, y: number, length: number, to = y): Reading {
	const share = shareAt(reading, y);
	return share < 1 && to > 0 && to < length ? { y: to, share, length } : { y: 0, share: 0, length };
}
