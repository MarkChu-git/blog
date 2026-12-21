import { act } from "@testing-library/react";
import { vi } from "vite-plus/test";

/** Narrow `T | null | undefined` to `T`, failing the test loudly instead of casting. */
export function must<T>(value: T | null | undefined, what = "value"): T {
	if (value === null || value === undefined) {
		throw new TypeError(`expected ${what} to exist`);
	}
	return value;
}

/** Stub `window.matchMedia`; `matching` lists the exact queries that should report a match. */
export function stubMatchMedia(matching: string[] = []) {
	const listeners = new Set<() => void>();
	const mql = (query: string) => ({
		matches: matching.includes(query),
		media: query,
		addEventListener: (_: string, fn: () => void) => listeners.add(fn),
		removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
		addListener: vi.fn<() => void>(),
		removeListener: vi.fn<() => void>(),
		dispatchEvent: () => false,
		onchange: null,
	});
	vi.stubGlobal("matchMedia", vi.fn<(query: string) => ReturnType<typeof mql>>(mql));
	return {
		/** Fire every registered `change` listener (e.g. after the OS scheme flips). */
		emitChange() {
			for (const fn of listeners) {
				fn();
			}
		},
		listenerCount: () => listeners.size,
	};
}

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
export const FINE_POINTER = "(hover: hover) and (pointer: fine)";

/**
 * Record whether React (or any earlier handler) prevented the default of the next click on
 * `target`, then cancel the click so jsdom does not try to navigate.
 */
export function watchClick() {
	const seen = { prevented: false, fired: false };
	const onClick = (e: Event) => {
		seen.fired = true;
		seen.prevented = e.defaultPrevented;
		e.preventDefault();
	};
	document.addEventListener("click", onClick);
	return {
		seen,
		stop: () => {
			document.removeEventListener("click", onClick);
		},
	};
}

/** Set a cookie such as "theme=dark" for the whole site. */
export function setCookie(pair: string) {
	// oxlint-disable-next-line unicorn/no-document-cookie
	document.cookie = `${pair}; path=/`;
}

/** Delete the cookie jar between tests. */
export function clearCookies() {
	for (const part of document.cookie.split(";")) {
		const name = part.split("=")[0]?.trim();
		if (name) {
			// oxlint-disable-next-line unicorn/no-document-cookie
			document.cookie = `${name}=; path=/; max-age=0`;
		}
	}
}

/** Resolve after the next animation frame, inside act() so React state updates flush. */
export async function nextFrame() {
	await act(async () => {
		// oxlint-disable-next-line promise/avoid-new
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => {
				resolve();
			});
		});
	});
}

/** The jsdom Window, for events (scroll, resize) that React Testing Library fires on it. */
export const win = () => must(document.defaultView);
