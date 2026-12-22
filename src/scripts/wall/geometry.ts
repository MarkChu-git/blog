/** Points per rounded corner, and rings over the bevel. */
const CORNER_STEPS = 5;
const BEVEL_STEPS = 5;

export interface KeyShape {
	/** Corner of the key (x, y), and whether the point moves with the face. */
	position: Float32Array;
	/** Direction out of the corner (x, y), then in and up along the bevel. */
	profile: Float32Array;
	index: Uint16Array;
}

/**
 * One keycap for every size of key: points only say which corner they belong to and how far they
 * are along its curves, and the vertex shader stretches them to the key's rectangle.
 */
export function keyShape(): KeyShape {
	const outline: [number, number, number, number][] = [];
	for (const [quarter, [x, y]] of [
		[1, 1],
		[-1, 1],
		[-1, -1],
		[1, -1],
	].entries()) {
		for (let i = 0; i <= CORNER_STEPS; i++) {
			const angle = ((quarter + i / CORNER_STEPS) * Math.PI) / 2;
			outline.push([x, y, Math.cos(angle), Math.sin(angle)]);
		}
	}
	const position: number[] = [];
	const profile: number[] = [];
	const ring = (moves: number, inwards: number, up: number) => {
		for (const [x, y, dx, dy] of outline) {
			position.push(x, y, moves);
			profile.push(dx, dy, inwards, up);
		}
	};
	ring(0, 0, 0);
	for (let i = 0; i <= BEVEL_STEPS; i++) {
		const angle = ((i / BEVEL_STEPS) * Math.PI) / 2;
		ring(1, 1 - Math.cos(angle), Math.sin(angle));
	}
	position.push(0, 0, 1);
	profile.push(0, 0, 1, 1);

	const index: number[] = [];
	const around = outline.length;
	const rings = BEVEL_STEPS + 2;
	const centre = around * rings;
	for (let i = 0; i < around; i++) {
		const next = (i + 1) % around;
		for (let r = 0; r < rings - 1; r++) {
			const low = r * around;
			const high = low + around;
			index.push(low + i, low + next, high + next, low + i, high + next, high + i);
		}
		index.push((rings - 1) * around + i, (rings - 1) * around + next, centre);
	}
	return {
		position: new Float32Array(position),
		profile: new Float32Array(profile),
		index: new Uint16Array(index),
	};
}
