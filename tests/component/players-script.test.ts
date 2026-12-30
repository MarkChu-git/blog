import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { bringPlayers } from "../../src/scripts/players";

let arrive: () => void;

function near(this: unknown, tell: IntersectionObserverCallback) {
	return {
		observe: (target: Element) => {
			arrive = () => {
				tell([{ target, isIntersecting: true } as IntersectionObserverEntry], {} as never);
			};
		},
		disconnect: vi.fn<() => void>(),
	};
}

function show() {
	vi.stubGlobal("IntersectionObserver", near);
	document.body.innerHTML = `<figure class="embed-own"><a class="embed-wait">card</a><template><iframe src="https://a.test/1"></iframe></template></figure>`;
	bringPlayers(document.body, new AbortController().signal);
	return document.querySelector("a");
}

describe("the player of another site", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("is asked for when somebody is near, and not before", () => {
		show();
		expect(document.querySelector("iframe")).toBeNull();
		arrive();
		expect(document.querySelector("iframe")?.src).toBe("https://a.test/1");
	});

	it("has a card in its place until it is there", () => {
		const card = show();
		arrive();
		expect(card?.hidden).toBe(false);
		document.querySelector("iframe")?.dispatchEvent(new Event("load"));
		expect(card?.hidden).toBe(true);
	});
});
