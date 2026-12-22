import { describe, expect, it } from "vite-plus/test";

import { elapsed } from "../../src/scripts/clock";

describe("the time between two frames", () => {
	it("is in seconds, and never a long step", () => {
		expect(elapsed(1000, 1016)).toBeCloseTo(0.016);
		expect(elapsed(1000, 9000)).toBe(0.04);
	});

	it("does not run backwards when the first frame began before it was asked for", () => {
		expect(elapsed(1000, 700)).toBe(0);
	});
});
