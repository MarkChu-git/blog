import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { keyShape } from "../../src/features/wall/geometry";
import { parseColor, RIGS, toLinear } from "../../src/features/wall/rig";
import { fragment, vertex } from "../../src/features/wall/shader";
import {
	advance,
	isStill,
	pressure,
	push,
	WAVE,
	type Spring,
	type Wave,
} from "../../src/features/wall/springs";

describe("springs", () => {
	it("settles on its target from anywhere, however uneven the frames are", async () => {
		await fc.assert(
			fc.property(
				fc.double({ min: -0.5, max: 0.5, noNaN: true }),
				fc.double({ min: 0, max: 0.3, noNaN: true }),
				fc.array(fc.double({ min: 0.001, max: 0.04, noNaN: true }), {
					minLength: 200,
					maxLength: 200,
				}),
				(at, target, frames) => {
					const spring: Spring = { at, speed: 0 };
					let time = 0;
					for (const dt of frames) {
						advance(spring, target, dt);
						time += dt;
						expect(Math.abs(spring.at)).toBeLessThan(1);
					}
					while (time < 3) {
						advance(spring, target, 0.016);
						time += 0.016;
					}
					expect(isStill(spring, target)).toBe(true);
				},
			),
			{ numRuns: 40 },
		);
	});

	it("goes in faster than it comes back", () => {
		const down: Spring = { at: 0, speed: 0 };
		const up: Spring = { at: 0.2, speed: 0 };
		advance(down, 0.2, 0.06);
		advance(up, 0, 0.06);
		expect(down.at).toBeGreaterThan(0.12);
		expect(up.at).toBeGreaterThan(0.12);
	});
});

describe("pressure", () => {
	it("is full on the key, fades with the distance and is gone out of reach", () => {
		expect(pressure(-1)).toBe(pressure(0));
		expect(pressure(0)).toBeCloseTo(0.26);
		expect(pressure(0.3)).toBeLessThan(pressure(0));
		expect(pressure(0.3)).toBeGreaterThan(pressure(0.6));
		expect(pressure(0.9)).toBe(0);
		expect(pressure(5)).toBe(0);
	});
});

/** The pushes a wave gives something at a distance while it crosses the wall. */
const hits = (distance: number) => {
	const wave: Wave = { x: 0, y: 0, age: 0, strength: 4 };
	const dt = 1 / 60;
	const all: number[] = [];
	while (wave.age * WAVE < 24) {
		wave.age += dt;
		const force = push(wave, distance, dt);
		if (force > 0) {
			all.push(force);
		}
	}
	return all;
};

describe("waves", () => {
	it("hit everything exactly once as they pass, and weaker further out", () => {
		expect(hits(2)).toHaveLength(1);
		expect(hits(12)).toHaveLength(1);
		expect(hits(12)[0]).toBeLessThan(hits(2)[0]);
	});
});

describe("the keycap", () => {
	const { position, profile, index } = keyShape();
	const points = position.length / 3;

	it("has as many profiles as points, and only triangles between points that exist", () => {
		expect(profile).toHaveLength(points * 4);
		expect(index.length % 3).toBe(0);
		expect(Math.max(...index)).toBe(points - 1);
	});

	it("is closed on top and round at the edge: every normal has length one", () => {
		for (let i = 0; i < points; i++) {
			const [x, y, inwards, up] = profile.subarray(i * 4, i * 4 + 4);
			const length = Math.hypot(x * (1 - inwards), y * (1 - inwards), up);
			expect(length).toBeCloseTo(1, 5);
		}
	});
});

describe("light and materials", () => {
	it("reads a computed colour as linear light", () => {
		expect(parseColor("rgb(255, 255, 255)")).toStrictEqual([1, 1, 1]);
		expect(parseColor("rgb(0, 0, 0)")).toStrictEqual([0, 0, 0]);
		expect(parseColor("rgba(27, 28, 34, 0.5)")).toStrictEqual([27, 28, 34].map((c) => toLinear(c)));
		expect(parseColor("")).toStrictEqual([0, 0, 0]);
	});

	it("lets the pointer matter more at night than by day", () => {
		expect(RIGS.dark.lampColor[0]).toBeGreaterThan(RIGS.light.lampColor[0]);
		expect(RIGS.dark.sky[0]).toBeLessThan(RIGS.light.sky[0]);
	});

	it("writes numbers into the shaders as GLSL floats", () => {
		for (const source of [vertex, fragment]) {
			expect(source.startsWith("#version 300 es")).toBe(true);
			expect(source).not.toMatch(/undefined|NaN|\[object/u);
			expect(source).toContain("-0.6200");
		}
	});
});
