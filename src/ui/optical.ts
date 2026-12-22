/**
 * How much air a letter has on its left, as a part of the type size, in Geist at the weight of
 * titles (what small type has is taken off). A stem stands well inside its box, a bowl half as far,
 * the foot of an A at the edge; a Chinese character sits in the middle of a square.
 */
const BEARINGS: [RegExp, number][] = [
	[/^[BDEFHIKLMNPRbhiklmnpru]/u, 0.065],
	[/^[CGJOQSUWacdegoqstz\d\p{Script=Han}]/u, 0.03],
];

/**
 * Large type starts on the margin line by its ink, not by its box: without this "Docs" stands 3px
 * to the right of the text under it. For the element that has the type size.
 */
export function hangTitle(title: unknown) {
	const air = typeof title === "string" ? BEARINGS.find(([letters]) => letters.test(title)) : null;
	return air ? { marginInlineStart: `${-air[1]}em` } : undefined;
}
