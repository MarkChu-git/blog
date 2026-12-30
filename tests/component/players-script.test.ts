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

function show(src = "https://a.test/1") {
	vi.stubGlobal("IntersectionObserver", near);
	document.body.innerHTML = `<figure class="embed-own"><a class="embed-wait">card</a><template><iframe src="${src}"></iframe></template></figure>`;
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

	it("wears the theme chosen here, until somebody has pressed something in it", async () => {
		const root = document.documentElement;
		vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn<() => void>() }));
		root.dataset.theme = "dark";
		show("https://a.test/1?theme={theme}");
		arrive();
		const frame = document.querySelector("iframe");
		expect(frame?.src).toBe("https://a.test/1?theme=dark");
		root.dataset.theme = "light";
		await vi.waitFor(() => {
			expect(frame?.src).toBe("https://a.test/1?theme=light");
		});
		frame?.focus();
		dispatchEvent(new Event("blur"));
		root.dataset.theme = "dark";
		await Promise.resolve();
		expect(frame?.src).toBe("https://a.test/1?theme=light");
		delete root.dataset.theme;
	});
});
