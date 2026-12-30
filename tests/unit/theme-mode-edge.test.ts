import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
	nextThemeMode,
	THEME_MODES,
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

	it("comes by every mode that the button has a sign for, and by no other", () => {
		let mode: ThemeMode = "system";
		const visited = THEME_MODES.map(() => {
			mode = nextThemeMode(mode);
			return mode;
		});
		expect(visited).toStrictEqual(["light", "dark", "system"]);
		expect(THEME_MODES.toSorted()).toStrictEqual(["dark", "light", "system"]);
	});

	it("recovers from an unknown mode by going to system", () => {
		expect(nextThemeMode("purple" as ThemeMode)).toBe("system");
	});
});
