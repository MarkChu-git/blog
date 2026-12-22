import { fireEvent } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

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
	document.body.innerHTML = `<div data-index><div data-glide id="g">
		<div data-glide-item id="i0"><a href="#" id="l0">zero</a></div>
		<div data-glide-item id="i1"><a href="#" id="l1">one</a></div>
		<p id="plain">not an item</p>
	</div>
	<div data-preview data-active></div>
	<div data-preview></div></div>`;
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

const active = () =>
	[...document.querySelectorAll<HTMLElement>("[data-preview]")].map((el) =>
		Object.hasOwn(el.dataset, "active"),
	);

describe("previews", () => {
	it("shows the preview of the row under the pointer and keeps the last one", () => {
		over(items[1]);
		expect(active()).toStrictEqual([false, true]);
		fireEvent.pointerLeave(container);
		expect(active()).toStrictEqual([false, true]);
		over(items[0]);
		expect(active()).toStrictEqual([true, false]);
	});
});

const isTucked = () => "tucked" in document.documentElement.dataset;
const scrollTo = (y: number) => {
	Object.defineProperty(globalThis, "scrollY", { value: y, configurable: true });
	globalThis.dispatchEvent(new Event("scroll"));
};

describe("the masthead's tray", () => {
	it("stays near the top of the page", () => {
		scrollTo(0);
		scrollTo(150);
		expect(isTucked()).toBe(false);
	});

	it("steps aside on the way down and returns on the way up", () => {
		scrollTo(0);
		scrollTo(400);
		expect(isTucked()).toBe(true);
		scrollTo(600);
		expect(isTucked()).toBe(true);
		scrollTo(560);
		expect(isTucked()).toBe(false);
	});

	it("ignores a scroll too small to be meant, in either direction", () => {
		scrollTo(0);
		scrollTo(600);
		scrollTo(590);
		expect(isTucked()).toBe(true);
		scrollTo(500);
		scrollTo(510);
		expect(isTucked()).toBe(false);
	});

	it("adds up many small steps", () => {
		scrollTo(0);
		scrollTo(600);
		for (let y = 595; y > 560; y -= 5) {
			scrollTo(y);
		}
		expect(isTucked()).toBe(false);
	});

	it("is always back at the top", () => {
		scrollTo(600);
		scrollTo(0);
		expect(isTucked()).toBe(false);
	});
});
