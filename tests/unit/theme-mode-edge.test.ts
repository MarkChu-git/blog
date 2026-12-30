import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
	nextThemeMode,
	type ThemeMode,
	writeThemeCookie,
} from "../../src/features/theme-switch/theme-mode";

afterEach(() => vi.unstubAllGlobals());

describe("writeThemeCookie", () => {
	it("writes a one-year, site-wide, lax cookie", () => {
		for (const mode of ["light", "dark", "system"] as ThemeMode[]) {
			const doc = { cookie: "" };
			vi.stubGlobal("document", doc);
			writeThemeCookie(mode);
			expect(doc.cookie, `[${mode}]`).toBe(`theme=${mode}; path=/; max-age=31536000; samesite=lax`);
		}
	});
});

describe("nextThemeMode", () => {
	it("returns to the start after three steps", () => {
		for (const mode of ["system", "light", "dark"] as ThemeMode[]) {
			const once = nextThemeMode(mode);
			const twice = nextThemeMode(once);
			expect(nextThemeMode(twice)).toBe(mode);
		}
	});

	it("visits every mode exactly once per cycle", () => {
		const seen = new Set<ThemeMode>();
		let mode: ThemeMode = "system";
		for (let i = 0; i < 3; i++) {
			mode = nextThemeMode(mode);
			seen.add(mode);
		}
		expect([...seen].toSorted()).toStrictEqual(["dark", "light", "system"]);
	});

	it("recovers from an unknown mode by going to system", () => {
		expect(nextThemeMode("purple" as ThemeMode)).toBe("system");
	});
});
