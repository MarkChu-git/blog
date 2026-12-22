import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { purgeAstryx, usedModules } from "../../config/astryx-css";

const modules = usedModules();
const library = readFileSync("node_modules/@astryxdesign/core/dist/astryx.css", "utf8");

describe("the library's stylesheet, cut to what the site uses", () => {
	it("follows the site's imports into the library", () => {
		expect(modules.some((file) => file.endsWith("/CommandPalette/CommandPalette.js"))).toBe(true);
		expect(modules.some((file) => file.includes("/DateInput/"))).toBe(false);
	});

	it("follows what a component imports itself", () => {
		const alone = usedModules(["CommandPalette"]);
		expect(alone.some((file) => !file.includes("/CommandPalette/"))).toBe(true);
	});

	it("drops the rules of components nobody imports, and is much smaller for it", async () => {
		const css = await purgeAstryx(library, modules);
		expect(css.length).toBeLessThan(library.length * 0.6);
	});

	it("keeps a used atom, and drops an unused one", async () => {
		const source = readFileSync(modules.find((f) => f.endsWith("/Button/Button.js")) ?? "", "utf8");
		const used = /"(?<atom>x[0-9a-z]{5,})/u.exec(source)?.groups?.atom ?? "";
		const css = await purgeAstryx(`.${used}{color:red}.x0unused0{color:red}`, modules);
		expect(css).toContain(used);
		expect(css).not.toContain("x0unused0");
	});

	it("never touches a rule that is not an atom: tokens, resets and named classes", async () => {
		const kept = ":root{--color-text:red}.astryx-anything{color:red}@layer reset{a{color:red}}";
		await expect(purgeAstryx(kept, modules)).resolves.toBe(kept);
	});
});
