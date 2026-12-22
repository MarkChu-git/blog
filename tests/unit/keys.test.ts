import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { SEAT, WALL, wall, type Block } from "../../src/ui/keys";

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
