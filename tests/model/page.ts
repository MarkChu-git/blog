import { JSDOM } from "jsdom";

/** What the scripts of a page take from the browser. */
const NAMES = [
	"window",
	"document",
	"Element",
	"HTMLElement",
	"Event",
	"getComputedStyle",
] as const;

/** Made by the browser, not by a script: jsdom keeps that where only it can write. */
function trust(event: object) {
	for (const symbol of Object.getOwnPropertySymbols(event)) {
		const inner: unknown = Reflect.get(event, symbol);
		if (inner && typeof inner === "object" && "isTrusted" in inner) {
			inner.isTrusted = true;
		}
	}
}

/**
 * A page for the site's small scripts, without layout: a model says where things are. Each call
 * takes the place of the page before.
 */
export function openPage(html: string) {
	const { window } = new JSDOM(html, { pretendToBeVisual: true, url: "https://example.com/" });
	for (const name of NAMES) {
		Object.defineProperty(globalThis, name, {
			value: name === "window" ? window : window[name],
			configurable: true,
			writable: true,
		});
	}
	globalThis.matchMedia = () => ({ matches: false }) as MediaQueryList;
	globalThis.CSS = { supports: () => true } as unknown as typeof CSS;
	const { document } = window;

	const send = (target: EventTarget, type: string, values: object = {}) => {
		const event = new window.Event(type, { bubbles: !/enter|leave/u.test(type), cancelable: true });
		for (const [name, value] of Object.entries(values)) {
			Object.defineProperty(event, name, { value });
		}
		trust(event);
		target.dispatchEvent(event);
		return event;
	};
	return {
		window,
		document,
		send,
		close: () => {
			window.close();
		},
	};
}

/** More of what a browser has, for a script that needs it. */
export function give(values: object) {
	for (const [name, value] of Object.entries(values)) {
		Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
	}
}

/** A box on the screen, from the left edge and the width of it. */
export const box = (left: number, width: number, top = 0, height = 40) =>
	({
		left,
		right: left + width,
		width,
		top,
		bottom: top + height,
		height,
		x: left,
		y: top,
	}) as DOMRect;
