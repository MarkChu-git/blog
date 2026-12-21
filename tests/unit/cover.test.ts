import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { BLOCKS, compose, SEAT, WALL, wall, type Block } from "../../src/ui/cover";

const area = (b: Block) => b.w * b.h;
const places = (seed: string) => {
	const blocks = compose(seed);
	return { blocks, layouts: [blocks, blocks.map((b) => b.to)] };
};
const overlap = (a: Block, b: Block) =>
	Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
	Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

describe("compose", () => {
	it("always draws the same cover for a slug, and different ones for different slugs", () => {
		expect(compose("hello-world")).toStrictEqual(compose("hello-world"));
		const covers = ["a", "b", "c", "hello", "你好"].map((s) => JSON.stringify(compose(s)));
		expect(new Set(covers).size).toBe(covers.length);
	});

	it("fills the whole cover without overlaps, at rest and rearranged, for any slug", async () => {
		await fc.assert(
			fc.property(fc.string(), (seed) => {
				for (const layout of places(seed).layouts) {
					expect(layout).toHaveLength(BLOCKS);
					const total = layout.reduce((sum, b) => sum + area(b), 0);
					// Percentages are rounded to two decimals.
					expect(Math.abs(total - 10_000)).toBeLessThan(5);
					for (const [i, a] of layout.entries()) {
						expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(0);
						expect(Math.max(a.x + a.w, a.y + a.h)).toBeLessThan(100.02);
						for (const b of layout.slice(i + 1)) {
							expect(overlap(a, b)).toBeLessThan(2);
						}
					}
				}
			}),
		);
	});

	it("gives every cover one nose, its smallest block", async () => {
		await fc.assert(
			fc.property(fc.string(), (seed) => {
				const { blocks } = places(seed);
				const noses = blocks.filter((b) => b.tone === "nose");
				expect(noses).toHaveLength(1);
				expect(area(noses[0])).toBeLessThanOrEqual(Math.min(...blocks.map(area)) + 1);
			}),
		);
	});
});

describe("wall", () => {
	it("fills every cell around the cat's seat exactly once, for any name", async () => {
		await fc.assert(
			fc.property(fc.string(), (seed) => {
				const keys: Block[] = [...wall(seed), SEAT];
				const cells = keys.flatMap((k) =>
					Array.from(
						{ length: k.w * k.h },
						(_, i) => `${k.x + (i % k.w)},${k.y + Math.floor(i / k.w)}`,
					),
				);
				expect(cells).toHaveLength(WALL.columns * WALL.rows);
				expect(new Set(cells).size).toBe(cells.length);
				for (const k of keys) {
					expect(k.x + k.w).toBeLessThanOrEqual(WALL.columns);
					expect(k.y + k.h).toBeLessThanOrEqual(WALL.rows);
				}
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
