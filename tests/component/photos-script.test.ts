import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const WIDTH = 400;

async function show(photos: number) {
	document.body.innerHTML = `<div class="insta-photos">
		<div class="insta-track" tabindex="0">${"<div></div>".repeat(photos)}</div>
		<button hidden></button><button hidden></button>
		<div class="insta-dots" hidden>${"<i></i>".repeat(photos)}</div></div>`;
	const track = document.querySelector<HTMLElement>(".insta-track");
	const [back, next] = document.querySelectorAll("button");
	const dots = document.querySelector<HTMLElement>(".insta-dots");
	if (!track || !dots) {
		throw new Error("no photos");
	}
	Object.defineProperty(track, "clientWidth", { value: WIDTH });
	Object.assign(track, {
		scrollBy: ({ left = 0 }: ScrollToOptions) => {
			track.scrollLeft += left;
			track.dispatchEvent(new Event("scroll"));
		},
	});
	vi.resetModules();
	const { placeIn, workPhotos } = await import("../../src/scripts/photos");
	workPhotos(document.body);
	const at = () => [...dots.children].findIndex((dot) => dot.matches("[data-at]"));
	return { track, back, next, dots, at, placeIn };
}

afterEach(() => {
	document.body.innerHTML = "";
});

describe("several pictures of a post", () => {
	it("are turned by the arrows, which are there where there is something to turn to", async () => {
		const { track, back, next, dots, at } = await show(3);
		expect([dots.hidden, back.hidden, next.hidden, at()]).toStrictEqual([false, true, false, 0]);
		next.click();
		expect([back.hidden, next.hidden, at()]).toStrictEqual([false, false, 1]);
		next.focus();
		next.click();
		expect([back.hidden, next.hidden, at()]).toStrictEqual([false, true, 2]);
		// The key is gone, and the keyboard is where it can go on.
		expect(document.activeElement).toBe(track);
		back.click();
		expect(at()).toBe(1);
	});

	it("follow a finger, to the picture that has more room", async () => {
		const { track, at, placeIn } = await show(3);
		track.scrollLeft = WIDTH * 0.6;
		track.dispatchEvent(new Event("scroll"));
		expect(at()).toBe(1);
		expect(placeIn(10, 0)).toBe(0);
	});
});
