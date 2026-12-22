import type { Tone } from "../../ui/keys";

/** The materials in the order the shader knows them; the last is the bed the keys stand in. */
export const TONES: Tone[] = ["fur", "slate", "milk", "nose"];
export const BED_TONE = TONES.length;

/** How a theme is lit. Colours of light are linear, in units where 1 is a white wall at noon. */
export interface Rig {
	/** The wide light up and to the left: place, then size. */
	window: [number, number, number, number];
	windowColor: [number, number, number];
	/** The light that follows the pointer: size, then colour. */
	lampSize: number;
	lampColor: [number, number, number];
	sky: [number, number, number];
	studio: number;
	exposure: number;
}

export const RIGS: Record<"light" | "dark", Rig> = {
	/** White ceramic by a window in the morning. */
	light: {
		window: [2, -9, 8, 2.4],
		windowColor: [236, 232, 226],
		lampSize: 0.7,
		lampColor: [15, 14.4, 13.4],
		sky: [0.6, 0.62, 0.67],
		studio: 0.6,
		exposure: 0.98,
	},
	/** Black keys at night, with one lamp on. */
	dark: {
		window: [3, -8, 8, 2.2],
		windowColor: [150, 158, 178],
		lampSize: 0.75,
		lampColor: [40, 38.8, 37.2],
		sky: [0.3, 0.32, 0.37],
		studio: 1.1,
		exposure: 1.05,
	},
};

/** An sRGB channel (0 to 255) as an amount of light. */
export const toLinear = (channel: number) => (channel / 255) ** 2.2;

/** "rgb(28, 29, 36)", as getComputedStyle gives it, as linear light. */
export function parseColor(value: string): [number, number, number] {
	const [r = 0, g = 0, b = 0] = (value.match(/[\d.]+/gu) ?? []).map(Number);
	return [toLinear(r), toLinear(g), toLinear(b)];
}

/** Calls back whenever the page turns light or dark, by its button or with the system. */
export function onTheme(change: () => void): void {
	new MutationObserver(change).observe(document.documentElement, {
		attributeFilter: ["data-theme"],
	});
	globalThis.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", change);
}
