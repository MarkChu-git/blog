import { beforeEach, describe, expect, it, vi, type MockInstance } from "vite-plus/test";

import { decide, holdStill, type Owner } from "../../src/features/wall/hold";

const FROM = { x: 100, y: 100, time: 1000 };

describe("whose a finger is", () => {
	it.each<[string, number, number, number, Owner]>([
		["nobody's while it trembles", 4, 8, 119, "open"],
		["the light's once it has rested", 0, 0, 120, "light"],
		["the light's after a rest, wherever it is by then", 0, 90, 120, "light"],
		["the page's when it goes down", 0, 9, 16, "page"],
		["the page's when it goes up", 0, -9, 16, "page"],
		["the page's when it goes more down than sideways", 20, 21, 16, "page"],
		["the page's when it goes both ways alike", 20, 20, 16, "page"],
		["the light's when it goes right", 5, 0, 16, "light"],
		["the light's when it goes left", -5, 4, 16, "light"],
		["the light's when it goes more sideways than up", 21, -20, 16, "light"],
		["nobody's just before it goes sideways", 4, 0, 16, "open"],
	])("is %s", (_, across, down, after, owner) => {
		const to = { x: FROM.x + across, y: FROM.y + down, time: FROM.time + after };
		expect(decide("open", FROM, to)).toBe(owner);
	});

	it("is decided once", () => {
		expect(decide("page", FROM, { x: 300, y: 100, time: 2000 })).toBe("page");
		expect(decide("light", FROM, { x: 100, y: 300, time: 1016 })).toBe("light");
	});
});

let area: EventTarget;
let listen: MockInstance<EventTarget["addEventListener"]>;

/** A touch event with these fingers, and whether the page was kept from scrolling by it. */
function touch(type: string, time: number, fingers: [x: number, y: number][], cancelable = true) {
	const event = new Event(type, { cancelable });
	Object.defineProperties(event, {
		touches: { value: fingers.map(([clientX, clientY]) => ({ clientX, clientY })) },
		timeStamp: { value: time },
	});
	const prevent = vi.spyOn(event, "preventDefault");
	area.dispatchEvent(event);
	return prevent.mock.calls.length > 0;
}

beforeEach(() => {
	area = new EventTarget();
	listen = vi.spyOn(area, "addEventListener");
	holdStill(area as HTMLElement);
});

describe("the page under a finger on the wall", () => {
	it("stands still from when the finger has rested until it is put down anew", () => {
		touch("touchstart", 1000, [[50, 50]]);
		expect(touch("touchmove", 1100, [[50, 54]])).toBe(false);
		expect(touch("touchmove", 1120, [[50, 54]])).toBe(true);
		expect(touch("touchmove", 1130, [[50, 300]])).toBe(true);
		touch("touchstart", 2000, [[50, 50]]);
		expect(touch("touchmove", 2016, [[50, 90]])).toBe(false);
		expect(touch("touchmove", 2500, [[90, 90]])).toBe(false);
	});

	it("scrolls and zooms with two fingers, and with one that was there before", () => {
		expect(touch("touchmove", 500, [[90, 0]])).toBe(false);
		touch("touchstart", 1000, [
			[50, 50],
			[80, 80],
		]);
		expect(touch("touchmove", 1500, [[90, 50]])).toBe(false);
	});

	it("is not asked to stop when it is scrolling already: browsers complain about that", () => {
		touch("touchstart", 1000, [[50, 50]]);
		expect(touch("touchmove", 1500, [[90, 50]], false)).toBe(false);
	});

	it("never waits for a finger to be put down, only for it to move", () => {
		const options = listen.mock.calls.map(([type, , how]) => [type, how]);
		expect(options).toStrictEqual([
			["touchstart", { passive: true }],
			["touchmove", { passive: false }],
		]);
	});
});
