// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import * as fc from "fast-check";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { Masthead } from "../../src/ui/Masthead";
import { Tilt } from "../../src/ui/showcase/Tilt";
import type { ThemeMode } from "../../src/ui/theme-mode";
import { FINE_POINTER, must, nextFrame, stubMatchMedia } from "../component/helpers";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const noop = vi.fn<(mode: ThemeMode) => void>();
const segment = fc.stringMatching(/^[a-z0-9-]{1,8}$/u);

function currentLinks(pathname: string, urls: string[]) {
	const { container } = render(
		createElement(Masthead, {
			siteTitle: "S",
			menu: urls.map((url) => ({ label: url, url })),
			pathname,
			isLoggedIn: false,
			mode: "system",
			onModeChange: noop,
		}),
	);
	const current = [...container.querySelectorAll("nav a[aria-current='page']")].map((a) =>
		a.getAttribute("href"),
	);
	cleanup();
	return current;
}

describe("masthead active link", () => {
	it("marks a section link for the section root and every nested path", async () => {
		stubMatchMedia();
		await fc.assert(
			fc.property(segment, fc.array(segment, { maxLength: 3 }), (section, rest) => {
				const path = ["", section, ...rest].join("/");
				expect(currentLinks(path, ["/", `/${section}`])).toStrictEqual([`/${section}`]);
			}),
			{ numRuns: 40 },
		);
	});

	it("never marks a link whose path only shares a string prefix", async () => {
		stubMatchMedia();
		await fc.assert(
			fc.property(segment, segment, (section, extra) => {
				expect(currentLinks(`/${section}${extra}`, [`/${section}`])).toStrictEqual([]);
			}),
			{ numRuns: 40 },
		);
	});
});

describe("tilt", () => {
	const RECT = { left: 40, top: 30, width: 300, height: 180 };

	function pointer(fx: number, fy: number) {
		stubMatchMedia([FINE_POINTER]);
		vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
			...RECT,
			right: RECT.left + RECT.width,
			bottom: RECT.top + RECT.height,
			x: RECT.left,
			y: RECT.top,
			toJSON: () => ({}),
		});
		const view = render(createElement(Tilt, null, createElement("span", null, "c")));
		const el = must(view.container.querySelector<HTMLElement>(".tilt"));
		fireEvent.pointerMove(el, {
			clientX: RECT.left + fx * RECT.width,
			clientY: RECT.top + fy * RECT.height,
		});
		return { el, view };
	}

	it("keeps --tx/--ty within [-1, 1] for any pointer inside the box", async () => {
		await fc.assert(
			fc.property(
				fc.double({ min: 0, max: 1, noNaN: true }),
				fc.double({ min: 0, max: 1, noNaN: true }),
				async (fx, fy) => {
					const { el, view } = pointer(fx, fy);
					await nextFrame();
					const tx = Number(el.style.getPropertyValue("--tx"));
					const ty = Number(el.style.getPropertyValue("--ty"));
					view.unmount();
					expect(Math.abs(tx)).toBeLessThanOrEqual(1);
					expect(Math.abs(ty)).toBeLessThanOrEqual(1);
					expect(tx).toBeCloseTo(fx * 2 - 1, 3);
					expect(ty).toBeCloseTo(fy * 2 - 1, 3);
				},
			),
			{ numRuns: 25 },
		);
	});

	it("always returns to rest after the pointer leaves", async () => {
		await fc.assert(
			fc.property(
				fc.double({ min: 0, max: 1, noNaN: true }),
				fc.double({ min: 0, max: 1, noNaN: true }),
				async (fx, fy) => {
					const { el, view } = pointer(fx, fy);
					fireEvent.pointerLeave(el);
					await nextFrame();
					const rest = [
						el.style.getPropertyValue("--tx"),
						el.style.getPropertyValue("--ty"),
						el.dataset.tilting,
					];
					view.unmount();
					expect(rest).toStrictEqual(["0.000", "0.000", undefined]);
				},
			),
			{ numRuns: 25 },
		);
	});
});
