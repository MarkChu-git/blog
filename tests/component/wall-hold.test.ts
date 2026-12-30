import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { holdStill, REST, TREMBLE } from "../../src/features/wall/hold";

interface Finger {
	x: number;
	y: number;
}

let area: HTMLElement;

function touch(type: string, time: number, fingers: Finger[], cancelable = true) {
	const event = new Event(type, { bubbles: true, cancelable });
	Object.defineProperties(event, {
		touches: { value: fingers.map(({ x, y }) => ({ clientX: x, clientY: y })) },
		timeStamp: { value: time },
	});
	area.dispatchEvent(event);
	return event.defaultPrevented;
}

beforeEach(() => {
	area = document.createElement("div");
	holdStill(area);
});

describe("a finger on the wall", () => {
	it("scrolls the page when it sets out down or up at once, for as long as it is there", () => {
		touch("touchstart", 0, [{ x: 100, y: 100 }]);
		expect(touch("touchmove", 16, [{ x: 101, y: 120 }])).toBe(false);
		expect(touch("touchmove", REST * 4, [{ x: 200, y: 121 }])).toBe(false);
	});

	it("holds the page when it rested, whichever way it goes then", async () => {
		await fc.assert(
			fc.property(
				fc.integer({ min: -300, max: 300 }),
				fc.integer({ min: -300, max: 300 }),
				fc.integer({ min: REST, max: 5000 }),
				(x, y, time) => {
					touch("touchstart", 0, [{ x: 0, y: 0 }]);
					expect(touch("touchmove", time, [{ x, y }])).toBe(true);
				},
			),
		);
	});

	it("may tremble while it rests", () => {
		touch("touchstart", 0, [{ x: 0, y: 0 }]);
		expect(touch("touchmove", 20, [{ x: 1, y: TREMBLE }])).toBe(false);
		expect(touch("touchmove", REST, [{ x: 2, y: 40 }])).toBe(true);
	});

	it("holds the page at once when it goes sideways, and then down as well", () => {
		touch("touchstart", 0, [{ x: 0, y: 0 }]);
		expect(touch("touchmove", 16, [{ x: TREMBLE, y: 2 }])).toBe(true);
		expect(touch("touchmove", 32, [{ x: TREMBLE, y: 90 }])).toBe(true);
	});

	it("has let go when it is put down again", () => {
		touch("touchstart", 0, [{ x: 0, y: 0 }]);
		touch("touchmove", REST, [{ x: 0, y: 50 }]);
		touch("touchstart", 1000, [{ x: 0, y: 0 }]);
		expect(touch("touchmove", 1016, [{ x: 0, y: 50 }])).toBe(false);
	});

	it("leaves two fingers to zoom, and a page that is already scrolling alone", () => {
		const two = [
			{ x: 0, y: 0 },
			{ x: 50, y: 50 },
		];
		touch("touchstart", 0, two);
		expect(touch("touchmove", REST * 2, two)).toBe(false);
		touch("touchstart", 0, [{ x: 0, y: 0 }]);
		expect(touch("touchmove", REST * 2, [{ x: 0, y: 50 }], false)).toBe(false);
	});
});
