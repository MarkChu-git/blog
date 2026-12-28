import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { purgeAstryx, usedCode } from "../../config/astryx-css";

const code = await usedCode();
const library = readFileSync("node_modules/@astryxdesign/core/dist/astryx.css", "utf8");

describe("the library's stylesheet, cut to what the site uses", () => {
	it("follows the site's imports into the library, and what those import", () => {
		// The names the parts give themselves: the palette, and the list it is made with.
		expect(code).toContain("CommandPalette");
		expect(code).toContain("function Divider");
		expect(code).not.toContain("function DateInput");
	});

	it("leaves out what is only exported beside a part in use", async () => {
		const alone = await usedCode([`export { Avatar } from "@astryxdesign/core/Avatar";`]);
		expect(alone).toContain("function Avatar");
		expect(alone).not.toContain("function AvatarStatusDot");
		expect(code).not.toContain("function BottomSheetPanel");
	});

	it("drops the rules of components nobody imports, and is much smaller for it", async () => {
		const css = await purgeAstryx(library, code);
		expect(css.length).toBeLessThan(library.length * 0.5);
	});

	it("keeps a used atom, and drops an unused one", async () => {
		const used = /"(?<atom>x[0-9a-z]{5,})/u.exec(code)?.groups?.atom ?? "";
		const css = await purgeAstryx(`.${used}{color:red}.x0unused0{color:red}`, code);
		expect(css).toContain(used);
		expect(css).not.toContain("x0unused0");
	});

	it("never touches a rule that is not an atom: tokens, resets and named classes", async () => {
		const kept = ":root{--color-text:red}.astryx-anything{color:red}@layer reset{a{color:red}}";
		await expect(purgeAstryx(kept, code)).resolves.toBe(kept);
	});
});
