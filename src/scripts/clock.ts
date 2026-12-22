/** The longest step a movement takes at once: a tab that was asleep must not make it jump. */
const LONGEST = 40;

/**
 * Seconds between two frames. The first frame carries the time at which it began, which can be
 * before the moment it was asked for, a lot when shaders were compiled in between; time that runs
 * backwards would fling everything away from where it is going.
 */
export const elapsed = (before: number, now: number): number =>
	Math.min(LONGEST, Math.max(0, now - before)) / 1000;
