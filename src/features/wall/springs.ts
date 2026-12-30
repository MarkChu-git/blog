/** The movement of the keys: each is a damped spring that can be pushed in and hit by a wave. */
export interface Spring {
	/** Depth under the resting height, in cells. */
	at: number;
	speed: number;
}

/** Quick to give way, slow and a little loose on the way back. */
const PRESS = { stiffness: 900, damping: 46 };
const RETURN = { stiffness: 120, damping: 13 };

const STEP = 1 / 120;

/** Moves a spring towards a depth for `seconds`, in steps short enough to stay stable. */
export function advance(spring: Spring, target: number, seconds: number): void {
	const { stiffness, damping } = target > spring.at ? PRESS : RETURN;
	for (let left = seconds; left > 1e-6; left -= STEP) {
		const dt = Math.min(STEP, left);
		spring.speed += (stiffness * (target - spring.at) - damping * spring.speed) * dt;
		spring.at += spring.speed * dt;
	}
}

export const isStill = (spring: Spring, target: number) =>
	Math.abs(spring.at - target) < 0.0008 && Math.abs(spring.speed) < 0.004;

/** How far a key goes in when the pointer is `distance` cells from its edge (negative: on it). */
export function pressure(distance: number, depth = 0.26, reach = 0.9): number {
	const near = Math.min(1, Math.max(0, 1 - distance / reach));
	return depth * near * near * (3 - 2 * near);
}

/** Cells a wave travels in a second. */
export const WAVE = 17;

export interface Wave {
	x: number;
	y: number;
	/** Seconds since it started. */
	age: number;
	strength: number;
}

/** The push a wave gives something `distance` cells from its start during the last `dt` seconds. */
export function push(wave: Wave, distance: number, dt: number): number {
	const front = wave.age * WAVE;
	if (distance > front || distance <= front - dt * WAVE) {
		return 0;
	}
	return wave.strength / (1 + distance * 0.35);
}
