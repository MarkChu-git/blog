import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { workSounds } from "../../src/scripts/sound";

// jsdom plays nothing, so a test says what the sound is at.
const frames = new Map<number, FrameRequestCallback>();
let isPaused = true;

function sound(error: Partial<MediaError> | null = null) {
	document.body.innerHTML = `<div class="sound">
		<button data-play="Play" data-pause="Pause"></button>
		<input type="range"><span data-time></span>
		<a href="/x" data-elsewhere>Elsewhere</a><audio controls></audio></div>`;
	const panel = document.querySelector<HTMLElement>(".sound");
	const audio = document.querySelector("audio");
	const key = document.querySelector("button");
	if (!panel || !audio || !key) {
		throw new Error("no sound");
	}
	Object.defineProperty(audio, "paused", { get: () => isPaused });
	Object.defineProperty(audio, "error", { value: error });
	workSounds(document.body, new AbortController().signal);
	const turn = (to: "play" | "pause") => {
		isPaused = to === "pause";
		audio.dispatchEvent(new Event(to));
	};
	return { panel, audio, key, turn };
}

beforeEach(() => {
	isPaused = true;
	frames.clear();
	let last = 0;
	vi.stubGlobal("requestAnimationFrame", (then: FrameRequestCallback) => {
		last += 1;
		frames.set(last, then);
		return last;
	});
	vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("the player of a sound", () => {
	it("follows it once, however often it was stopped before the next frame", () => {
		const { turn } = sound();
		turn("play");
		turn("pause");
		turn("play");
		turn("pause");
		turn("play");
		expect(frames.size).toBe(1);
		const [[id, draw] = []] = frames;
		frames.delete(id ?? 0);
		draw?.(0);
		expect(frames.size).toBe(1);
	});

	it("says that there is nothing to play when that comes later", () => {
		const { panel, audio, key } = sound();
		expect(key.disabled).toBe(false);
		audio.dispatchEvent(new Event("error"));
		expect(key.disabled).toBe(true);
		expect(panel.dataset.silent).toBe("");
	});

	it("says so too when it was known before the script came", () => {
		const { panel, key } = sound({ code: 4 });
		expect(key.disabled).toBe(true);
		expect(panel.dataset.silent).toBe("");
	});
});
