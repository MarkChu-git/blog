// @vitest-environment jsdom
import { readFileSync } from "node:fs";

import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vite-plus/test";

import {
	currentThemeMode,
	nextThemeMode,
	writeThemeCookie,
	type ThemeMode,
} from "../../src/features/theme-switch/theme-mode";

const mode = fc.constantFrom<ThemeMode>("light", "dark", "system");

function clearCookies() {
	for (const part of document.cookie.split(";")) {
		const name = part.split("=")[0]?.trim();
		if (name) {
			// oxlint-disable-next-line unicorn/no-document-cookie
			document.cookie = `${name}=; path=/; max-age=0`;
		}
	}
}

/** The script that puts the stored choice on the page before the first paint. */
const headScript = [
	...readFileSync("src/layouts/Base.astro", "utf8").matchAll(
		/<script is:inline>(?<code>[\s\S]*?)<\/script>/gu,
	),
]
	.map(([, code]) => code ?? "")
	.find((code) => code.includes("document.cookie"));

/** The mode a page starts in with the cookies there are. */
function storedMode(): ThemeMode {
	delete document.documentElement.dataset.theme;
	const script = document.createElement("script");
	script.textContent = headScript ?? "";
	document.head.appendChild(script);
	script.remove();
	return currentThemeMode();
}

afterEach(clearCookies);

describe("nextThemeMode", () => {
	it("is a 3-cycle: applying it three times returns to the start", async () => {
		await fc.assert(
			fc.property(mode, (m) => {
				let current = m;
				for (let step = 0; step < 3; step += 1) {
					current = nextThemeMode(current);
				}
				expect(current).toBe(m);
			}),
		);
	});
});

describe("theme cookie", () => {
	it("round-trips every mode through write then read", async () => {
		await fc.assert(
			fc.property(mode, (m) => {
				writeThemeCookie(m);
				expect(storedMode()).toBe(m);
			}),
		);
	});

	it("the last write wins", async () => {
		await fc.assert(
			fc.property(fc.array(mode, { minLength: 1, maxLength: 8 }), (writes) => {
				for (const w of writes) {
					writeThemeCookie(w);
				}
				expect(storedMode()).toBe(writes.at(-1));
			}),
		);
	});

	it("is not confused by unrelated cookies, whatever their names and values", async () => {
		const name = fc.stringMatching(/^[a-z]{1,8}$/u).filter((n) => n !== "theme");
		const value = fc.stringMatching(/^[A-Za-z0-9]{0,8}$/u);
		const jar = fc.array(fc.tuple(name, value), { maxLength: 5 });
		await fc.assert(
			fc.property(mode, jar, (m, others) => {
				clearCookies();
				for (const [n, v] of others) {
					// oxlint-disable-next-line unicorn/no-document-cookie
					document.cookie = `${n}=${v}; path=/`;
				}
				writeThemeCookie(m);
				expect(storedMode()).toBe(m);
			}),
		);
	});

	it("falls back to system for any value that is not exactly a mode", async () => {
		// Includes near-misses such as "darkness" or "lights", which a prefix match would accept.
		const nearMiss = fc
			.tuple(mode, fc.stringMatching(/^[a-z]{1,4}$/u))
			.map(([m, suffix]) => `${m}${suffix}`);
		const bad = fc
			.oneof(nearMiss, fc.stringMatching(/^[a-z]{0,10}$/u))
			.filter((v) => v !== "light" && v !== "dark" && v !== "system");
		await fc.assert(
			fc.property(bad, (v) => {
				clearCookies();
				// oxlint-disable-next-line unicorn/no-document-cookie
				document.cookie = `theme=${v}; path=/`;
				expect(storedMode()).toBe("system");
			}),
		);
	});

	it("does not read a cookie whose name merely ends in 'theme'", async () => {
		await fc.assert(
			fc.property(mode, fc.stringMatching(/^[a-z]{1,6}$/u), (m, prefix) => {
				clearCookies();
				// oxlint-disable-next-line unicorn/no-document-cookie
				document.cookie = `${prefix}theme=${m}; path=/`;
				expect(storedMode()).toBe("system");
			}),
		);
	});
});
