import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { Tilt } from "../../src/ui/showcase/Tilt";
import { FINE_POINTER, must, nextFrame, REDUCED_MOTION, stubMatchMedia } from "./helpers";

const RECT = {
	left: 100,
	top: 50,
	width: 200,
	height: 100,
	right: 300,
	bottom: 150,
	x: 100,
	y: 50,
	toJSON: () => ({}),
};

function renderTilt() {
	render(
		<Tilt style={{ opacity: 0.5 }}>
			<span>child</span>
		</Tilt>,
	);
	return must(screen.getByText("child").parentElement);
}

beforeEach(() => {
	vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(RECT);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("tilt on a fine pointer", () => {
	beforeEach(() => {
		stubMatchMedia([FINE_POINTER]);
	});

	it("maps the pointer position to -1..1 custom properties", async () => {
		const el = renderTilt();
		fireEvent.pointerMove(el, { clientX: 300, clientY: 50 });
		await nextFrame();
		expect(el.style.getPropertyValue("--tx")).toBe("1.000");
		expect(el.style.getPropertyValue("--ty")).toBe("-1.000");
	});

	it("resets the offsets and the flag when the pointer leaves", async () => {
		const el = renderTilt();
		fireEvent.pointerMove(el, { clientX: 300, clientY: 150 });
		await nextFrame();
		fireEvent.pointerLeave(el);
		expect(el.dataset.tilting).toBeUndefined();
		await nextFrame();
		expect(el.style.getPropertyValue("--tx")).toBe("0.000");
		expect(el.style.getPropertyValue("--ty")).toBe("0.000");
	});

	it("coalesces many moves in one frame into one style write", async () => {
		const el = renderTilt();
		const set = vi.spyOn(el.style, "setProperty");
		for (const x of [120, 160, 220, 280]) {
			fireEvent.pointerMove(el, { clientX: x, clientY: 100 });
		}
		await nextFrame();
		expect(set).toHaveBeenCalledTimes(2);
		expect(el.style.getPropertyValue("--tx")).toBe("0.800");
	});

	it("detaches its listeners on unmount", () => {
		const { unmount } = render(<Tilt>x</Tilt>);
		const el = screen.getByText("x");
		unmount();
		fireEvent.pointerMove(el, { clientX: 150, clientY: 75 });
		expect(el.dataset.tilting).toBeUndefined();
	});
});

describe("tilt when motion is unwanted", () => {
	it("does nothing with reduced motion", () => {
		stubMatchMedia([FINE_POINTER, REDUCED_MOTION]);
		const el = renderTilt();
		fireEvent.pointerMove(el, { clientX: 300, clientY: 150 });
		expect(el.dataset.tilting).toBeUndefined();
		expect(el.style.getPropertyValue("--tx")).toBe("");
	});

	it("does nothing on touch devices (no fine hover pointer)", () => {
		stubMatchMedia([]);
		const el = renderTilt();
		fireEvent.pointerMove(el, { clientX: 300, clientY: 150 });
		expect(el.dataset.tilting).toBeUndefined();
	});
});
