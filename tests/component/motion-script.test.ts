import { fireEvent } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { must, stubMatchMedia } from "./helpers";

// src/scripts/motion.ts decorates [data-glide] containers present when it is imported.
function rect(top: number, height: number) {
	return {
		top,
		height,
		bottom: top + height,
		left: 0,
		right: 100,
		width: 100,
		x: 0,
		y: top,
	} as DOMRect;
}

let container: HTMLElement;
let items: HTMLElement[];
let pill: HTMLElement;

beforeAll(async () => {
	stubMatchMedia();
	document.body.innerHTML = `<div data-glide id="g">
		<div data-glide-item id="i0"><a href="#" id="l0">zero</a></div>
		<div data-glide-item id="i1"><a href="#" id="l1">one</a></div>
		<p id="plain">not an item</p>
	</div>
	<div data-light id="near"></div>
	<div data-lit id="far"></div>`;
	must(document.querySelector<HTMLElement>("#near")).getBoundingClientRect = () => rect(400, 100);
	must(document.querySelector<HTMLElement>("#far")).getBoundingClientRect = () => rect(2000, 100);
	container = must(document.querySelector<HTMLElement>("#g"));
	items = [...document.querySelectorAll<HTMLElement>("[data-glide-item]")];
	container.getBoundingClientRect = () => rect(100, 200);
	items[0].getBoundingClientRect = () => rect(110, 40);
	items[1].getBoundingClientRect = () => rect(170, 60);
	// @ts-expect-error -- a side-effect script with no exports, so TypeScript sees no module
	await import("../../src/scripts/motion");
	pill = must(container.querySelector<HTMLElement>(".glide-pill"));
});

const over = (el: Element, pointerType = "mouse") => {
	fireEvent.pointerOver(el, { pointerType });
};

beforeEach(() => {
	fireEvent.pointerLeave(container);
});

afterEach(() => {
	fireEvent.focusOut(container);
});

describe("glide highlight", () => {
	it("inserts one aria-hidden pill as the container's first child", () => {
		expect(container.firstElementChild).toBe(pill);
		expect(pill.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelectorAll(".glide-pill")).toHaveLength(1);
	});

	it("places the pill over the hovered item, relative to the container", () => {
		over(items[1]);
		expect(pill.style.transform).toBe("translateY(70px)");
		expect(pill.style.height).toBe("60px");
		expect(pill.style.opacity).toBe("1");
	});

	it("follows the pointer from one item to another", () => {
		over(items[0]);
		expect(pill.style.transform).toBe("translateY(10px)");
		over(items[1].querySelector("a") as Element);
		expect(pill.style.transform).toBe("translateY(70px)");
	});

	it("ignores touch and pen pointers", () => {
		over(items[0], "touch");
		expect(pill.style.opacity).not.toBe("1");
		over(items[0], "pen");
		expect(pill.style.opacity).not.toBe("1");
	});

	it("hides the pill when the pointer leaves", () => {
		over(items[0]);
		fireEvent.pointerLeave(container);
		expect(pill.style.opacity).toBe("0");
	});
});

const panel = (id: string) => must(document.querySelector<HTMLElement>(`#${id}`));
const pointerAt = (clientX: number, clientY: number, pointerType = "mouse") => {
	fireEvent.pointerMove(document.body, { clientX, clientY, pointerType });
};

describe("light", () => {
	it("tells a panel where the pointer is, from the panel's own corner, and leaves far ones dark", async () => {
		pointerAt(30, 420);
		await expect.poll(() => panel("near").dataset.near).toBe("");
		expect(panel("near").style.getPropertyValue("--lx")).toBe("30px");
		expect(panel("near").style.getPropertyValue("--ly")).toBe("20px");
		expect(panel("far").dataset.near).toBeUndefined();
	});

	it("goes out when the pointer moves away", async () => {
		pointerAt(30, 420);
		await expect.poll(() => panel("near").dataset.near).toBe("");
		pointerAt(30, 1200);
		await expect.poll(() => panel("near").dataset.near).toBeUndefined();
	});

	it("ignores touch", () => {
		const frame = vi.spyOn(globalThis, "requestAnimationFrame");
		pointerAt(30, 420, "touch");
		expect(frame).not.toHaveBeenCalled();
		frame.mockRestore();
	});
});
