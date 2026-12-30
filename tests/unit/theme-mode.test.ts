import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { currentThemeMode, nextThemeMode } from "../../src/features/theme-switch/theme-mode";

afterEach(() => vi.unstubAllGlobals());

describe("nextThemeMode", () => {
	it("cycles system -> light -> dark -> system", () => {
		expect(nextThemeMode("system")).toBe("light");
		expect(nextThemeMode("light")).toBe("dark");
		expect(nextThemeMode("dark")).toBe("system");
	});
});

const page = (theme?: string) => {
	vi.stubGlobal("document", { documentElement: { dataset: { theme } } });
};

describe("currentThemeMode", () => {
	it("is what <html data-theme> says", () => {
		page("dark");
		expect(currentThemeMode()).toBe("dark");
		page("light");
		expect(currentThemeMode()).toBe("light");
	});
	it("is `system` without one, or with anything else", () => {
		page();
		expect(currentThemeMode()).toBe("system");
		page("purple");
		expect(currentThemeMode()).toBe("system");
	});
});
