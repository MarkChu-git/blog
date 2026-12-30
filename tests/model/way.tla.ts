import { follow, MEANT, TOP, type Way } from "../../src/features/masthead/way.ts";

/**
 * Every scroll there can be between these places, in every order, for the masthead's tray: they lie
 * on, just before and just after the two lines that decide.
 */
type Place = 0 | 150 | 159 | 160 | 170 | 184 | 185 | 194 | 195 | 300;

let y = 0;
let way: Way = { isAway: false, turned: 0, last: 0 };

export const scroll = (to: Place) => {
	y = to;
	way = follow(way, to);
};

/** The first tap on the drawn-in tray opens it (tray.ts). */
export const tap = () => {
	if (!way.isAway) {
		return;
	}
	way = { isAway: false, turned: y, last: way.last };
};

export const isOpenAtTheTop = () => y >= TOP || !way.isAway;
export const knowsThePlace = () => way.last === y;
/** No drift: however slowly one scrolls, it is noticed after `MEANT`. */
export const missesNothing = () => Math.abs(y - way.turned) <= MEANT;

interface Before {
	y: number;
	way: Way;
}

/** @always */
export const drawsInOnlyOnTheWayDown = (before: Before) =>
	before.way.isAway || !way.isAway || y > before.y;

/** @always */
export const opensOnlyOnTheWayBack = (before: Before) =>
	!before.way.isAway || way.isAway || y <= before.y;

/** @always */
export const oneLongScrollIsEnough = (before: Before) =>
	Math.abs(y - before.y) <= MEANT || way.isAway === (y > before.y && y >= TOP);
