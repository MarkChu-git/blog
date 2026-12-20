import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { useColorScheme } from "../../src/ui/useColorScheme";
import { stubMatchMedia } from "./helpers";

const LIGHT = "(prefers-color-scheme: light)";

afterEach(() => {
	delete document.documentElement.dataset.theme;
	vi.unstubAllGlobals();
});

describe("useColorScheme", () => {
	it("follows an explicit data-theme=dark even when the OS prefers light", () => {
		stubMatchMedia([LIGHT]);
		document.documentElement.dataset.theme = "dark";
		const { result } = renderHook(() => useColorScheme());
		expect(result.current).toBe("dark");
	});

	it("falls back to the OS preference when no theme attribute is set", () => {
		stubMatchMedia([LIGHT]);
		const { result } = renderHook(() => useColorScheme());
		expect(result.current).toBe("light");
	});

	it("ignores unrecognised data-theme values", () => {
		stubMatchMedia([LIGHT]);
		document.documentElement.dataset.theme = "sepia";
		const { result } = renderHook(() => useColorScheme());
		expect(result.current).toBe("light");
	});

	it("reacts to data-theme mutations", async () => {
		stubMatchMedia();
		const { result } = renderHook(() => useColorScheme());
		expect(result.current).toBe("dark");
		await act(async () => {
			document.documentElement.dataset.theme = "light";
			await Promise.resolve();
		});
		expect(result.current).toBe("light");
	});

	it("reacts to OS preference changes", () => {
		const media = stubMatchMedia();
		const { result } = renderHook(() => useColorScheme());
		expect(result.current).toBe("dark");
		stubMatchMedia([LIGHT]);
		act(() => {
			media.emitChange();
		});
		expect(result.current).toBe("light");
	});

	it("removes its media listener on unmount", () => {
		const media = stubMatchMedia();
		const { unmount } = renderHook(() => useColorScheme());
		expect(media.listenerCount()).toBe(1);
		unmount();
		expect(media.listenerCount()).toBe(0);
	});
});
