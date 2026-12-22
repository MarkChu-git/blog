/**
 * The wall of keys on the home page, laid by rule. The painted cat (public/favicon.png) is a
 * handful of flat blocks with a small pink nose; the wall is the same material around it. The
 * arrangement comes from a seed (the site's name), so it stays the same for good.
 */
export type Tone = "fur" | "milk" | "slate" | "nose";

/** Position and size in cells. */
export interface Block {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** A Lehmer generator: small, and its products stay within the safe integers. */
const MODULUS = 2_147_483_647;
const MULTIPLIER = 48_271;

/** Numbers from 0 to 1 that depend only on the seed: the same name, the same numbers. */
function random(seed: string): () => number {
	let state = 7;
	for (const char of seed) {
		state = (state * 131 + (char.codePointAt(0) ?? 0)) % MODULUS;
	}
	const roll = () => {
		state = (state * MULTIPLIER) % MODULUS;
		return state / MODULUS;
	};
	// The first few numbers of two similar names are close to each other; skip them.
	state ||= 1;
	roll();
	roll();
	roll();
	return roll;
}

export const WALL = { columns: 24, rows: 8 };
/** The cat's place in the wall. */
export const SEAT: Block = { x: 15, y: 2, w: 4, h: 4 };

const cell = (x: number, y: number) => y * WALL.columns + x;

/** The sizes of keys; the wide ones come up more often. */
const KEYS: [number, number][] = [
	[2, 1],
	[3, 1],
	[2, 2],
	[3, 2],
	[4, 2],
	[1, 1],
	[1, 2],
	[4, 1],
];

/**
 * Keys of different sizes laid like bricks around the places that are taken, filling a grid of 24
 * by 8 cells. One of the small ones that `isNosePlace` allows is the nose.
 */
export function layKeys(
	seed: string,
	places: readonly Block[],
	isNosePlace: (key: Block) => boolean,
): (Block & { tone: Tone })[] {
	const roll = random(seed);
	const taken = new Set<number>();
	const claim = (b: Block) => {
		for (let y = b.y; y < b.y + b.h; y++) {
			for (let x = b.x; x < b.x + b.w; x++) {
				taken.add(cell(x, y));
			}
		}
	};
	for (const place of places) {
		claim(place);
	}
	const keys: Block[] = [];
	for (let y = 0; y < WALL.rows; y++) {
		for (let x = 0; x < WALL.columns; x++) {
			if (taken.has(cell(x, y))) {
				continue;
			}
			const [w, h] = KEYS[Math.floor(roll() * KEYS.length)] ?? [1, 1];
			const key = { x, y, w: 1, h: y + h <= WALL.rows ? h : 1 };
			while (key.w < w && x + key.w < WALL.columns && !taken.has(cell(x + key.w, y))) {
				key.w++;
			}
			// Only a place can be in the way below; the rows under this one are otherwise free.
			for (let below = 1; below < key.h; below++) {
				for (let i = 0; i < key.w; i++) {
					if (taken.has(cell(x + i, y + below))) {
						key.h = below;
					}
				}
			}
			claim(key);
			keys.push(key);
		}
	}
	const small = keys.filter((k) => k.w * k.h <= 2 && isNosePlace(k));
	const nose = small[Math.floor(roll() * small.length)] ?? keys[0];
	return keys.map((key) => {
		const dice = roll();
		const tone: Tone = dice < 0.66 ? "fur" : dice < 0.93 ? "slate" : "milk";
		return Object.assign(key, { tone: key === nose ? ("nose" as const) : tone });
	});
}

/** The wall on the home page. Its nose is near the left edge of the picture, across from the cat. */
export const wall = (seed: string) =>
	layKeys(seed, [SEAT], (k) => k.y > 1 && k.y < WALL.rows - 1 && k.x > 2 && k.x < SEAT.x - 3);

/** The cat's place where a page is missing: it is the zero of 404. */
export const ZERO: Block = { x: 10, y: 2, w: 4, h: 4 };
/** A four of three keys, from its left upper corner. */
const FOUR: Block[] = [
	{ x: 0, y: 0, w: 1, h: 3 },
	{ x: 0, y: 3, w: 3, h: 1 },
	{ x: 3, y: 0, w: 1, h: 6 },
];
const FOURS = [5, 15].flatMap((left) =>
	FOUR.map(({ x, y, w, h }) => ({ x: x + left, y: y + 1, w, h })),
);

/**
 * The wall of a missing page: 404 in milk, which is nowhere else in it and stands out in either
 * theme.
 */
export function missingWall(seed: string): (Block & { tone: Tone })[] {
	const keys = layKeys(seed, [ZERO, ...FOURS], (k) => k.y > 1 && k.x > 2 && k.x < WALL.columns - 4);
	for (const key of keys) {
		if (key.tone === "milk") {
			key.tone = "slate";
		}
	}
	for (const four of FOURS) {
		keys.push({ ...four, tone: "milk" });
	}
	return keys;
}
