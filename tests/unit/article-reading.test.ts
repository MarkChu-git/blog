import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { relength, shareAt, type Reading } from "../../src/features/article/reading";

const fresh = (length: number): Reading => ({ y: 0, share: 0, length });

describe("shareAt", () => {
	it("is how much of the page is scrolled, as long as its length stays", () => {
		expect([0, 250, 500, 1000].map((y) => shareAt(fresh(1000), y))).toStrictEqual([
			0, 0.25, 0.5, 1,
		]);
	});

	it("stays at the ends where a browser goes past them", () => {
		expect(shareAt(fresh(1000), -80)).toBe(0);
		expect(shareAt(fresh(1000), 1080)).toBe(1);
	});

	it("is nothing on a page that is all there at once", () => {
		expect(shareAt(fresh(0), 0)).toBe(0);
	});

	it("shares out what is left over the way that is left, and what was read over the way back", () => {
		const reading = { y: 500, share: 0.5, length: 2500 };
		expect(shareAt(reading, 500)).toBe(0.5);
		expect(shareAt(reading, 1500)).toBe(0.75);
		expect(shareAt(reading, 2500)).toBe(1);
		expect(shareAt(reading, 250)).toBe(0.25);
	});
});

describe("relength", () => {
	it("leaves a reader where they are when the page grows or shrinks", () => {
		expect(relength(fresh(1000), 500, 2000)).toStrictEqual({ y: 500, share: 0.5, length: 2000 });
		expect(relength(fresh(1000), 500, 800)).toStrictEqual({ y: 500, share: 0.5, length: 800 });
	});

	it("does not say that somebody is done who was at the end of a page that goes on now", () => {
		const reading = relength(fresh(1000), 1000, 2000);
		expect(shareAt(reading, 1000)).toBe(0.5);
	});

	it("takes a reader along whom the browser moves with their lines", () => {
		const reading = relength(fresh(1000), 500, 1600, 1100);
		expect(reading).toStrictEqual({ y: 1100, share: 0.5, length: 1600 });
	});

	it("begins at nothing for whoever is at the top by then", () => {
		const reading = relength(fresh(2000), 1000, 1000, 0);
		expect(shareAt(reading, 1)).toBe(0.001);
	});

	it("goes back from the end step by step when the page is shorter than where they were", () => {
		for (const to of [500, 1000]) {
			const reading = relength(fresh(2000), 1000, 500, to);
			expect(shareAt(reading, 500)).toBe(1);
			expect(shareAt(reading, 499)).toBeCloseTo(0.998, 9);
		}
	});

	it("moves nothing by itself, and scrolling only the way somebody scrolls", async () => {
		const step = fc.record({
			y: fc.integer({ min: 0, max: 5000 }),
			by: fc.integer({ min: 1, max: 4000 }),
		});
		await fc.assert(
			fc.property(fc.array(step, { minLength: 1, maxLength: 12 }), (steps) => {
				let reading = fresh(6000);
				for (const { y, by } of steps) {
					const before = shareAt(reading, y);
					reading = relength(reading, y, 5000 + by);
					expect(shareAt(reading, y)).toBeCloseTo(before, 9);
					expect(shareAt(reading, y + by)).toBeGreaterThan(before);
					expect(shareAt(reading, y - by)).toBeLessThanOrEqual(before);
					expect(shareAt(reading, reading.length)).toBe(1);
				}
			}),
		);
	});
});
