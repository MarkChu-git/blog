import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
	nextThemeMode,
	readThemeCookie,
	type ThemeMode,
	writeThemeCookie,
} from "../../src/ui/theme-mode";

afterEach(() => vi.unstubAllGlobals());

const withCookie = (cookie: string) => {
	vi.stubGlobal("document", { cookie });
};

describe("readThemeCookie: parsing", () => {
	it("reads a valid mode wherever it sits in the cookie header", () => {
		const cases: [string, string][] = [
			["theme=light", "light"],
			["theme=dark", "dark"],
			["theme=system", "system"],
			["a=1; theme=dark; b=2", "dark"],
			["a=1;theme=light", "light"],
			["a=1;   theme=light", "light"],
			["theme=dark; theme=light", "dark"],
			["theme=dark;", "dark"],
		];
		for (const [cookie, expected] of cases) {
			withCookie(cookie);
			expect(readThemeCookie(), `[${cookie}]`).toBe(expected);
		}
	});

	it("falls back to system for a missing, unknown or mis-named cookie", () => {
		const cookies = [
			"",
			"a=1; b=2",
			"theme=",
			"theme=purple",
			"theme=LIGHT",
			"xtheme=dark",
			"my-theme=dark",
			"a=theme=dark",
			"THEME=dark",
		];
		for (const cookie of cookies) {
			withCookie(cookie);
			expect(readThemeCookie(), `[${cookie}]`).toBe("system");
		}
	});

	it("does not accept a longer value that merely starts with a mode", () => {
		for (const cookie of ["theme=darkness", "theme=lightning", "theme=darker"]) {
			withCookie(cookie);
			expect(readThemeCookie(), `[${cookie}]`).toBe("system");
		}
	});
});

describe("writeThemeCookie", () => {
	it("writes a one-year, site-wide, lax cookie", () => {
		for (const mode of ["light", "dark", "system"] as ThemeMode[]) {
			const doc = { cookie: "" };
			vi.stubGlobal("document", doc);
			writeThemeCookie(mode);
			expect(doc.cookie, `[${mode}]`).toBe(`theme=${mode}; path=/; max-age=31536000; samesite=lax`);
		}
	});

	it("round-trips every mode through a cookie jar", () => {
		// Browsers keep only `name=value` in document.cookie, never the attributes.
		let jar = "";
		vi.stubGlobal("document", {
			get cookie() {
				return jar;
			},
			set cookie(value: string) {
				jar = value.split(";")[0];
			},
		});
		for (const mode of ["light", "dark", "system"] as ThemeMode[]) {
			writeThemeCookie(mode);
			expect(readThemeCookie(), `[${mode}]`).toBe(mode);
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
