import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { nextThemeMode, readThemeCookie } from "../../src/ui/theme-mode";

afterEach(() => vi.unstubAllGlobals());

describe("nextThemeMode", () => {
	it("cycles system -> light -> dark -> system", () => {
		expect(nextThemeMode("system")).toBe("light");
		expect(nextThemeMode("light")).toBe("dark");
		expect(nextThemeMode("dark")).toBe("system");
	});
});

describe("readThemeCookie", () => {
	it("is `system` on the server", () => {
		expect(readThemeCookie()).toBe("system");
	});
	it("reads a valid cookie", () => {
		vi.stubGlobal("document", { cookie: "a=1; theme=dark; b=2" });
		expect(readThemeCookie()).toBe("dark");
	});
	it("ignores unknown values", () => {
		vi.stubGlobal("document", { cookie: "theme=purple" });
		expect(readThemeCookie()).toBe("system");
	});
});
