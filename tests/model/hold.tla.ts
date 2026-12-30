import { decide, REST, TREMBLE, type Owner } from "../../src/features/wall/hold.ts";

/**
 * Every way a finger can go on the wall, in steps on, before and after the lines that decide
 * whether it has taken the light or scrolls the page.
 */
const START = { x: 0, y: 0, time: 0 };

let time = 0;
let owner: Owner = "open";
/** Whether it has been further up or down than a tremble, and not yet sideways. */
let isFlick = false;

export const move = (x: 0 | 4 | 5 | 40, y: 0 | 4 | 8 | 9 | 40, at: 1 | 60 | 119 | 120 | 200) => {
	if (at <= time) {
		return;
	}
	time = at;
	const was = owner;
	owner = decide(owner, START, { x, y, time });
	if (was === "open") {
		isFlick = y > TREMBLE && x <= y && time < REST;
	}
};

export const aFlickScrolls = () => !isFlick || owner === "page";
export const restingTakesTheLight = () => time < REST || owner !== "open";

/** @always */
export const staysWithIt = (before: { owner: Owner }) =>
	before.owner === "open" || owner === before.owner;
