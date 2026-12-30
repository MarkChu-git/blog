import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { missingWall, SEAT, WALL, wall, ZERO, type Block } from "../../src/features/wall/keys";

/** How often each cell is covered, and whether anything stands out. */
function coverage(keys: Block[]) {
	const cells = keys.flatMap((k) =>
		Array.from({ length: k.w * k.h }, (_, i) => `${k.x + (i % k.w)},${k.y + Math.floor(i / k.w)}`),
	);
	return {
		covered: cells.length,
		cells: new Set(cells).size,
		isInside: keys.every((k) => k.x + k.w <= WALL.columns && k.y + k.h <= WALL.rows),
	};
}
const FULL = { covered: WALL.columns * WALL.rows, cells: WALL.columns * WALL.rows, isInside: true };

describe("wall", () => {
	it("fills every cell around the cat's seat exactly once, for any name", async () => {
		await fc.assert(
			fc.property(fc.string(), (seed) => {
				const keys: Block[] = [...wall(seed), SEAT];
				expect(coverage(keys)).toStrictEqual(FULL);
			}),
		);
	});

	it("is the same wall for the same name, with exactly one nose", async () => {
		await fc.assert(
			fc.property(fc.string(), (seed) => {
				expect(wall(seed)).toStrictEqual(wall(seed));
				expect(wall(seed).filter((k) => k.tone === "nose")).toHaveLength(1);
			}),
		);
	});
});

describe("the wall of a missing page", () => {
	it("is full, with two fours in milk on either side of the cat", () => {
		const keys = missingWall("404");
		expect(coverage([...keys, ZERO])).toStrictEqual(FULL);
		const milk = keys.filter((k) => k.tone === "milk");
		expect(milk.filter((k) => k.x + k.w <= ZERO.x)).toHaveLength(3);
		expect(milk.filter((k) => k.x >= ZERO.x + ZERO.w)).toHaveLength(3);
		expect(milk).toHaveLength(6);
	});
});
