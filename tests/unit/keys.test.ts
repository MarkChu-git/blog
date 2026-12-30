import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import {
	missingWall,
	SEAT,
	WALL,
	wall,
	ZERO,
	type Block,
	type Tone,
} from "../../src/features/wall/keys";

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

type Key = Block & { tone: Tone };

/** The wall in letters: each key is the first one of its tone, large in its upper left corner. */
function drawn(keys: Key[]): string[] {
	const rows = Array.from({ length: WALL.rows }, () =>
		Array.from({ length: WALL.columns }, () => "."),
	);
	for (const { x, y, w, h, tone } of keys) {
		for (let i = 0; i < w * h; i++) {
			const letter = tone.charAt(0);
			rows[y + Math.floor(i / w)][x + (i % w)] = i === 0 ? letter.toUpperCase() : letter;
		}
	}
	return rows.map((row) => row.join(""));
}

const NAMES = Array.from({ length: 400 }, (_, i) => `Name ${i}`);

/** The nose of each of many walls, and the keys it could have been. */
const noses = (lay: (seed: string) => Key[], isNear: (key: Block) => boolean) =>
	NAMES.map((name) => {
		const keys = lay(name);
		return {
			nose: keys.find(({ tone }) => tone === "nose"),
			near: keys.filter((key) => key.w * key.h <= 2 && isNear(key)),
			first: keys[0],
		};
	});

describe("a wall that is known by heart", () => {
	it("is on the home page: the name of the site gives these keys, for good", () => {
		expect(drawn(wall("Mark’s Blog"))).toStrictEqual([
			"FffFfSsssFfFSsSsssSssMFf",
			"FffffssssMmmMmmSsssssFff",
			"FfMmmmSsSmmmFSs....FffFf",
			"ffSssMmFsFfFfss....FfFff",
			"SssSsMFfFffFffF....FffFf",
			"sssssFfFfNnffff....Sssff",
			"SsFffffFfFfffFffFFfsssSs",
			"FffFFfFfFfffffffSffFfffS",
		]);
	});

	it("is on the 404, with the fours and no other milk in it", () => {
		expect(drawn(missingWall("404"))).toStrictEqual([
			"SFfffFfffFfffFffFSsFffSs",
			"sSssSMSsMffffFfMfSMfffFF",
			"FfFFsmssmN....SmSsmFFfSF",
			"fffFfmSsmF....SmssmfFfsf",
			"FfFffMmmmf....sMmmmSsssF",
			"SsfFfFffmF....FfFFmssssS",
			"ssFfffffmFFFffSsffmSsFff",
			"FffFFffFffffffFSFFfFffFf",
		]);
	});
});

describe("the nose of a wall", () => {
	it("is a small key to the left of the cat, away from the edges, wherever there is one", () => {
		const found = noses(wall, ({ x, y }) => y >= 2 && y <= 6 && x >= 3 && x <= 11);
		for (const { nose, near, first } of found) {
			expect(near.length > 0 ? near : [first]).toContain(nose);
		}
		// Not always the first of them.
		expect(found.filter(({ nose, near }) => nose === near[0]).length).toBeLessThan(200);
	});

	it("is anywhere between the edges on the 404, but for the first rows", () => {
		for (const { nose, near } of noses(missingWall, ({ x, y }) => y >= 2 && x >= 3 && x <= 19)) {
			expect(near).toContain(nose);
		}
	});
});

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
