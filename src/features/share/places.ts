import { SEAT, type Block } from "../wall/keys";

/** The size every service crops the least from. */
export const CARD = { width: 1200, height: 630 };

const rows = 7.6;
const columns = (rows * CARD.width) / CARD.height;

/** Names of the two pictures handed to the renderer beside the card. */
export const WALL_IMAGE = "wall";
export const BESIDE_IMAGE = "beside";

/** Sizes for a title, in px, from a word or two to a whole sentence. */
export const TITLE_SIZES = [112, 104, 96, 88, 80, 72, 66, 60, 54, 48, 42, 36, 30];

/** What stands beside the title: the cat, or the entry's own picture. */
export type Companion = "cat" | "picture";

/** The two large keys of a card, in cells of the wall. The cat keeps its place from the home page. */
export const PLACES: Record<Companion, { title: Block; beside: Block }> = {
	cat: { title: { x: 6, y: 1, w: 9, h: 5 }, beside: SEAT },
	// A picture is as wide as it is on the site, 3 by 2.
	picture: { title: { x: 6, y: 1, w: 7, h: 6 }, beside: { x: 13, y: 2, w: 6, h: 4 } },
};

/** The part of the wall on a card: both keys, in the middle. Left, top, width and height, in cells. */
export const VIEW: [number, number, number, number] = [
	SEAT.x + SEAT.w - 13 - (columns - 13) / 2,
	(8 - rows) / 2,
	columns,
	rows,
];

/** Walls to choose from, by the seed they are laid from; `scripts/share-walls.ts` renders them. */
export const WALLS: Record<Companion, string[]> = {
	cat: ["cat 186", "cat 203", "cat 67"],
	picture: ["picture 121", "picture 125", "picture 146"],
};

/** One of `count`, always the same for the same name. */
export function pick(name: string, count: number): number {
	let sum = 0;
	for (const char of name) {
		sum = (sum * 31 + (char.codePointAt(0) ?? 0)) % 65_521;
	}
	return sum % count;
}

/** A place on the card, in px. `inset` is in cells. */
export function toPixels({ x, y, w, h }: Block, inset: number) {
	const cell = CARD.width / columns;
	return {
		left: (x - VIEW[0] + inset) * cell,
		top: (y - VIEW[1] + inset) * cell,
		width: (w - 2 * inset) * cell,
		height: (h - 2 * inset) * cell,
	};
}

/** From the edge of the title's key to its face, in cells; then what is on it, in px. */
export const TITLE_INSET = 0.035;
export const PADDING = { block: 40, inline: 46 };
export const FOOTER = 34;
export const LINE = 48;
export const GAP = 18;

/** The room for a title on its key, in px. */
export function titleRoom(companion: Companion, hasLine: boolean) {
	const { width, height } = toPixels(PLACES[companion].title, TITLE_INSET);
	return {
		width: width - 2 * PADDING.inline,
		height: height - 2 * PADDING.block - FOOTER - 28 - (hasLine ? LINE + GAP : 0),
	};
}
