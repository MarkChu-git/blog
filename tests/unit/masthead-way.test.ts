import { describe, expect, it } from "vite-plus/test";

import { follow, type Way } from "../../src/features/masthead/way";

/** Whether the tray is drawn in after each scroll of a visit that begins at the top. */
function drawnIn(...places: number[]): boolean[] {
	let way: Way = { isAway: false, turned: 0, last: 0 };
	return places.map((y) => {
		way = follow(way, y);
		return way.isAway;
	});
}

describe("the tray of the masthead", () => {
	it.each([
		["is drawn in by a long scroll down", [400], [true]],
		["is drawn in from the line where the top ends, not above it", [159, 160], [false, false]],
		["is drawn in exactly on that line, coming from afar", [100, 160], [false, true]],
		["stays open at the top, however far one scrolled to get there", [159], [false]],
		["opens at the top, however short the way", [165, 159], [true, false]],
		["stays drawn in on the line itself after a short way back", [170, 160], [true, true]],
		["does not mind a tremble", [400, 376, 400, 376], [true, true, true, true]],
		["opens a pixel later", [400, 375], [true, false]],
		["opens when small steps back add up", [400, 390, 380, 370], [true, true, true, false]],
		[
			"counts them through a scroll that goes nowhere",
			[500, 480, 480, 470],
			[true, true, true, false],
		],
		["measures from the lowest place", [400, 420, 400, 395], [true, true, true, false]],
		["needs as much to be drawn in again", [400, 300, 324, 325], [true, false, false, true]],
		[
			"measures that from the highest place",
			[400, 300, 280, 304, 305],
			[true, false, false, false, true],
		],
		[
			"counts small steps down as well",
			[400, 300, 310, 310, 325],
			[true, false, false, false, true],
		],
	])("%s: %j", (_, places, expected) => {
		expect(drawnIn(...places)).toStrictEqual(expected);
	});
});
