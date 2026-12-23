interface Answer {
	cover?: unknown;
}

/**
 * Whether an answer takes the place of the one somebody else remembered meanwhile: one is better
 * than none, and one with a picture better than one without. Between equals the first one stays.
 */
export const beats = (mine: Answer | undefined, first: Answer | undefined): boolean =>
	mine !== undefined &&
	(first === undefined || (mine.cover !== undefined && first.cover === undefined));
