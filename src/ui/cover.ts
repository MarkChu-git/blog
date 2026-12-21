/**
 * Covers drawn by rule. The painted cat (public/favicon.png) is a handful of flat blocks with a
 * small pink nose; a cover is another arrangement of the same material. A rectangle is cut again
 * and again until there are seven blocks, the smallest one always becomes the nose, and the rest
 * take the other three colours of the painting. The cuts come from the slug, so an entry keeps its
 * cover for good, wherever it is shown.
 */
export type Tone = "fur" | "milk" | "slate" | "nose";

/** Position and size in percent of the cover. */
export interface Block {
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface PaintedBlock extends Block {
	tone: Tone;
	/** Where the block goes when the cover is touched. */
	to: Block;
}

export const BLOCKS = 7;
const COLUMNS = 12;
const ROWS = 8;
const CUTS = [0.25, 0.34, 0.5, 0.66, 0.75];

/** Colours for the six larger blocks, largest first. The seventh is the nose. */
const TONES: [Tone[], ...Tone[][]] = [
	["fur", "slate", "fur", "milk", "fur", "slate"],
	["slate", "fur", "fur", "milk", "slate", "fur"],
	["fur", "fur", "milk", "slate", "fur", "slate"],
	["fur", "slate", "fur", "fur", "milk", "fur"],
	["slate", "fur", "milk", "fur", "slate", "fur"],
];

/** A Lehmer generator: small, and its products stay within the safe integers. */
const MODULUS = 2_147_483_647;
const MULTIPLIER = 48_271;

/** Numbers from 0 to 1 that depend only on the seed: the same slug, the same numbers. */
function random(seed: string): () => number {
	let state = 7;
	for (const char of seed) {
		state = (state * 131 + (char.codePointAt(0) ?? 0)) % MODULUS;
	}
	const roll = () => {
		state = (state * MULTIPLIER) % MODULUS;
		return state / MODULUS;
	};
	// The first few numbers of two similar slugs are close to each other; skip them.
	state ||= 1;
	roll();
	roll();
	roll();
	return roll;
}

const byArea = (a: Block, b: Block) => b.w * b.h - a.w * a.h;

/** Cuts the grid into blocks, largest first. */
function cut(roll: () => number): Block[] {
	const blocks: Block[] = [{ x: 0, y: 0, w: COLUMNS, h: ROWS }];
	while (blocks.length < BLOCKS) {
		blocks.sort(byArea);
		// Mostly the largest block, sometimes the runner-up, so the sizes stay uneven.
		const [block] = blocks.splice(roll() < 0.72 ? 0 : Math.min(1, blocks.length - 1), 1);
		const across = block.w === block.h ? roll() < 0.5 : block.w > block.h;
		const length = across ? block.w : block.h;
		const share = CUTS[Math.floor(roll() * CUTS.length)] ?? 0.5;
		const at = Math.max(1, Math.min(length - 1, Math.round(length * share)));
		blocks.push(
			...(across
				? [
						{ ...block, w: at },
						{ ...block, x: block.x + at, w: block.w - at },
					]
				: [
						{ ...block, h: at },
						{ ...block, y: block.y + at, h: block.h - at },
					]),
		);
	}
	// Mirrored at random, or the first cuts would always leave the large blocks on the same side.
	const flipX = roll() < 0.5;
	const flipY = roll() < 0.5;
	return blocks.toSorted(byArea).map(({ x, y, w, h }) => ({
		x: flipX ? COLUMNS - x - w : x,
		y: flipY ? ROWS - y - h : y,
		w,
		h,
	}));
}

const percent = (part: number, whole: number) => Math.round((part / whole) * 10_000) / 100;
const toPercent = (b: Block): Block => ({
	x: percent(b.x, COLUMNS),
	y: percent(b.y, ROWS),
	w: percent(b.w, COLUMNS),
	h: percent(b.h, ROWS),
});

/** The cover of a slug: seven blocks, each with a second place to go to. */
export function compose(seed: string): PaintedBlock[] {
	const roll = random(seed);
	const blocks = cut(roll);
	const other = cut(random(`${seed}~`));
	const tones = TONES[Math.floor(roll() * TONES.length)] ?? TONES[0];
	return blocks.map((block, i) =>
		Object.assign(toPercent(block), { tone: tones[i] ?? "nose", to: toPercent(other[i] ?? block) }),
	);
}

export const WALL = { columns: 24, rows: 8 };
/** The cat's place in the wall, in cells. */
export const SEAT: Block = { x: 15, y: 2, w: 4, h: 4 };

const cell = (x: number, y: number) => y * WALL.columns + x;

/** The sizes of keys, in cells; the wide ones come up more often. */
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
 * The wall on the home page: keys of different sizes laid like bricks around the cat's seat,
 * filling a grid of 24 by 8 cells. One of the small ones is the nose.
 */
export function wall(seed: string): (Block & { tone: Tone })[] {
	const roll = random(seed);
	const taken = new Set<number>();
	const claim = (b: Block) => {
		for (let y = b.y; y < b.y + b.h; y++) {
			for (let x = b.x; x < b.x + b.w; x++) {
				taken.add(cell(x, y));
			}
		}
	};
	claim(SEAT);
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
			// Only the seat can be in the way below; the rows under this one are otherwise free.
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
	// The nose: a small key near the left edge of the picture, across from the cat.
	const small = keys.filter(
		(k) => k.w * k.h <= 2 && k.y > 1 && k.y < WALL.rows - 1 && k.x > 2 && k.x < SEAT.x - 3,
	);
	const nose = small[Math.floor(roll() * small.length)] ?? keys[0];
	return keys.map((key) => {
		const dice = roll();
		const tone: Tone = dice < 0.66 ? "fur" : dice < 0.93 ? "slate" : "milk";
		return Object.assign(key, { tone: key === nose ? ("nose" as const) : tone });
	});
}
