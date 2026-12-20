import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { ThemeMode } from "../../src/ui/theme-mode";
import { ThemeToggle } from "../../src/ui/ThemeToggle";
import { REDUCED_MOTION, stubMatchMedia } from "./helpers";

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

const noop = vi.fn<(mode: ThemeMode) => void>();
const button = () => screen.getByRole("button");

beforeEach(() => {
	stubMatchMedia();
});

afterEach(() => {
	removeViewTransitions();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	delete document.documentElement.dataset.themeVt;
});

describe("themeToggle labels", () => {
	it("announces each mode and the one it switches to", () => {
		const expected: [ThemeMode, string, string][] = [
			["system", "Auto", "Light"],
			["light", "Light", "Dark"],
			["dark", "Dark", "Auto"],
		];
		for (const [mode, current, next] of expected) {
			const { unmount } = render(<ThemeToggle mode={mode} onChange={noop} />);
			expect(button().getAttribute("aria-label")).toBe(`Theme: ${current}. Switch to ${next}.`);
			expect(button().getAttribute("title")).toBe(`Theme: ${current}`);
			unmount();
		}
	});

	it("draws a different icon for every mode", () => {
		const markup = (["light", "dark", "system"] as const).map((mode) => {
			const { container, unmount } = render(<ThemeToggle mode={mode} onChange={noop} />);
			const svg = container.querySelector("svg")?.innerHTML ?? "";
			unmount();
			return svg;
		});
		expect(new Set(markup).size).toBe(3);
	});
});

describe("themeToggle without the View Transitions API", () => {
	it("switches instantly to the next mode", async () => {
		const onChange = vi.fn<(mode: ThemeMode) => void>();
		render(<ThemeToggle mode="system" onChange={onChange} />);
		await userEvent.setup().click(button());
		expect(onChange).toHaveBeenCalledExactlyOnceWith("light");
	});
});

describe("themeToggle with the View Transitions API", () => {
	it("runs the mode change inside the transition and sets the marker attribute", async () => {
		const vt = installViewTransitions();
		const onChange = vi.fn<(mode: ThemeMode) => void>();
		render(<ThemeToggle mode="dark" onChange={onChange} />);
		await userEvent.setup().click(button());
		expect(vt.start).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
		expect(onChange).toHaveBeenCalledExactlyOnceWith("system");
		expect(document.documentElement.dataset.themeVt).toBe("");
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
		render(<ThemeToggle mode="light" onChange={noop} />);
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
		render(<ThemeToggle mode="light" onChange={noop} />);
		await userEvent.setup().click(button());
		expect(document.documentElement.dataset.themeVt).toBe("");
		vt.finish(void 0);
		await waitFor(() => {
			expect(document.documentElement.dataset.themeVt).toBeUndefined();
		});
	});

	it("skips the animation when the user prefers reduced motion", async () => {
		const vt = installViewTransitions();
		stubMatchMedia([REDUCED_MOTION]);
		const onChange = vi.fn<(mode: ThemeMode) => void>();
		render(<ThemeToggle mode="light" onChange={onChange} />);
		await userEvent.setup().click(button());
		expect(vt.start).not.toHaveBeenCalled();
		expect(onChange).toHaveBeenCalledExactlyOnceWith("dark");
		expect(document.documentElement.dataset.themeVt).toBeUndefined();
	});
});
