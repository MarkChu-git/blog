import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { nameThemeButton, toggleTheme } from "../../src/features/theme-switch/theme";
import { currentThemeMode, type ThemeMode } from "../../src/features/theme-switch/theme-mode";
import { ThemeToggle } from "../../src/features/theme-switch/ThemeToggle";
import { clearCookies, REDUCED_MOTION, stubMatchMedia } from "./helpers";

/** Install a fake View Transitions API; returns spies for the transition's lifecycle. */
function installViewTransitions() {
	const { promise: finished, resolve: finish } = Promise.withResolvers<undefined>();
	const start = vi.fn<(update: () => void) => { ready: Promise<void>; finished: Promise<void> }>(
		(update) => {
			update();
			return { ready: Promise.resolve(), finished };
		},
	);
	Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });
	const animate = vi.fn<(frames: unknown, options: unknown) => void>();
	Object.defineProperty(document.documentElement, "animate", {
		value: animate,
		configurable: true,
	});
	return { start, animate, finish };
}

function removeViewTransitions() {
	Reflect.deleteProperty(document, "startViewTransition");
	Reflect.deleteProperty(document.documentElement, "animate");
}

const { dataset } = document.documentElement;
const button = () => screen.getByRole("button");

/** The button as the page has it in this mode, with its script. */
function setup(mode: ThemeMode) {
	if (mode === "system") {
		delete dataset.theme;
	} else {
		dataset.theme = mode;
	}
	const view = render(<ThemeToggle />);
	button().addEventListener("click", () => {
		toggleTheme();
	});
	nameThemeButton();
	return view;
}

beforeEach(() => {
	stubMatchMedia();
});

afterEach(() => {
	removeViewTransitions();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	clearCookies();
	delete dataset.themeVt;
	delete dataset.theme;
});

describe("themeToggle labels", () => {
	it("announces each mode and the one it switches to", () => {
		const expected: [ThemeMode, string, string][] = [
			["system", "Auto", "Light"],
			["light", "Light", "Dark"],
			["dark", "Dark", "Auto"],
		];
		for (const [mode, current, next] of expected) {
			const { unmount } = setup(mode);
			expect(button().getAttribute("aria-label")).toBe(`Theme: ${current}. Switch to ${next}.`);
			expect(button().getAttribute("title")).toBe(`Theme: ${current}`);
			unmount();
		}
	});

	it("has a different icon for every mode", () => {
		setup("system");
		const icons = [...button().querySelectorAll("svg")];
		expect(icons.map((svg) => svg.dataset.themeIcon)).toStrictEqual(["light", "dark", "system"]);
		expect(new Set(icons.map((svg) => svg.innerHTML)).size).toBe(3);
	});
});

describe("themeToggle without the View Transitions API", () => {
	it("switches instantly to the next mode", async () => {
		setup("system");
		await userEvent.setup().click(button());
		expect(currentThemeMode()).toBe("light");
		expect(document.cookie).toContain("theme=light");
	});
});

describe("themeToggle with the View Transitions API", () => {
	it("runs the mode change inside the transition and sets the marker attribute", async () => {
		const vt = installViewTransitions();
		setup("dark");
		await userEvent.setup().click(button());
		expect(vt.start).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
		expect(currentThemeMode()).toBe("system");
		expect(document.cookie).toContain("theme=system");
		expect(dataset.themeVt).toBe("");
	});

	it("grows a circular clip-path from the button centre to the farthest corner", async () => {
		const vt = installViewTransitions();
		vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
			left: 100,
			top: 20,
			width: 40,
			height: 40,
			right: 140,
			bottom: 60,
			x: 100,
			y: 20,
			toJSON: () => ({}),
		});
		setup("light");
		await userEvent.setup().click(button());
		await waitFor(() => {
			expect(vt.animate).toHaveBeenCalledWith(expect.anything(), expect.anything());
		});
		const [frames, options] = vt.animate.mock.calls[0] as [
			{ clipPath: string[] },
			{ duration: number; pseudoElement: string },
		];
		const radius = Math.hypot(window.innerWidth - 120, window.innerHeight - 40);
		expect(frames.clipPath).toStrictEqual([
			`circle(0px at 120px 40px)`,
			`circle(${radius}px at 120px 40px)`,
		]);
		expect(options.pseudoElement).toBe("::view-transition-new(root)");
		expect(options.duration).toBe(600);
	});

	it("removes the marker attribute once the transition finishes", async () => {
		const vt = installViewTransitions();
		setup("light");
		await userEvent.setup().click(button());
		expect(dataset.themeVt).toBe("");
		vt.finish(void 0);
		await waitFor(() => {
			expect(dataset.themeVt).toBeUndefined();
		});
	});

	it("skips the animation when the user prefers reduced motion", async () => {
		const vt = installViewTransitions();
		stubMatchMedia([REDUCED_MOTION]);
		setup("light");
		await userEvent.setup().click(button());
		expect(vt.start).not.toHaveBeenCalled();
		expect(currentThemeMode()).toBe("dark");
		expect(document.cookie).toContain("theme=dark");
		expect(dataset.themeVt).toBeUndefined();
	});
});
