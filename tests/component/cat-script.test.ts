import { fireEvent } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { must, REDUCED_MOTION, stubMatchMedia } from "./helpers";

// src/scripts/cat.ts makes toys of the [data-cat-toy] elements present when it is imported.
let cat: HTMLElement;
const animate = vi.fn<(frames: Keyframe[], options: KeyframeAnimationOptions) => void>();
let calm = false;

beforeAll(async () => {
	stubMatchMedia();
	const real = matchMedia;
	vi.stubGlobal("matchMedia", (query: string) =>
		Object.defineProperty(real(query), "matches", {
			get: () => query === REDUCED_MOTION && calm,
		}),
	);
	document.body.innerHTML = `<span data-cat-toy><img alt=""></span>`;
	cat = must(document.querySelector<HTMLElement>("[data-cat-toy]"));
	Object.assign(cat, { setPointerCapture: vi.fn<(id: number) => void>() });
	Object.assign(must(cat.querySelector("img")), { animate });
	// @ts-expect-error -- a side-effect script with no exports, so TypeScript sees no module
	await import("../../src/scripts/cat");
});

afterEach(() => {
	calm = false;
	animate.mockClear();
});

const press = () => fireEvent.pointerDown(cat, { button: 0, clientX: 0, clientY: 0 });

describe("the cat", () => {
	it("follows the pointer while held and springs back after", async () => {
		press();
		expect(cat.dataset.held).toBe("");
		fireEvent.pointerMove(cat, { clientX: 60, clientY: 30 });
		expect(cat.style.transform).toContain("translate(60px, 30px)");
		fireEvent.pointerUp(cat);
		expect(cat.dataset.held).toBeUndefined();
		await vi.waitFor(
			() => {
				expect(cat.style.transform).toBe("");
			},
			{ timeout: 4000 },
		);
		expect(animate).not.toHaveBeenCalled();
	});

	it("hops on a plain click", () => {
		press();
		fireEvent.pointerUp(cat);
		expect(animate).toHaveBeenCalledExactlyOnceWith(
			expect.any(Array),
			expect.objectContaining({ duration: 620 }),
		);
	});

	it("stays put for people who prefer reduced motion", () => {
		calm = true;
		press();
		fireEvent.pointerMove(cat, { clientX: 60, clientY: 30 });
		expect(cat.style.transform).toBe("");
		fireEvent.pointerUp(cat);
		expect(animate).not.toHaveBeenCalled();
	});
});
