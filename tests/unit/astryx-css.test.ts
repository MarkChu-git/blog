import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import {
	cutAstryx,
	purgeAstryx,
	usedCode,
	variablesIn,
	withoutRepeats,
	withoutUnused,
} from "../../config/astryx-css";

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

	it("leaves out variables nobody asks for, and the other theme for a piece of a page", async () => {
		const { css, used } = await cutAstryx();
		const theme = readFileSync("src/ui/theme/cat.css", "utf8");
		const cut = withoutUnused(theme, used);
		for (const text of [css, cut]) {
			expect(text).not.toMatch(/--color-data-|data-astryx-media/u);
			expect(text.match(/\{/gu)).toHaveLength(text.match(/\}/gu)?.length ?? 0);
		}
		expect(library).toContain("--color-data-");
		expect(theme).toContain("data-astryx-media");
		// Every rule that is not of that is as it was.
		expect(cut).toContain('.astryx-heading[data-weight="bold"]');
		// Nobody has the part it is for.
		expect(code).not.toContain("function MediaTheme");
	});

	it("keeps a variable that is asked for, and what it is made of", () => {
		const css = ":root{--a:var(--b);--b:1px;--c:var(--d);--d:2px}p{margin:var(--a)}";
		const used = variablesIn([css]);
		expect([...used].toSorted()).toStrictEqual(["--a", "--b"]);
		expect(withoutUnused(css, used)).toBe(":root{--a:var(--b);--b:1px;}p{margin:var(--a)}");
		// A class keeps its rule, whatever it says.
		expect(withoutUnused(".x1{--d:2px}.x2{--d:2px;top:0}", used)).toBe(".x1{--d:2px}.x2{top:0}");
		expect(withoutUnused(":root, .x1{--d:2px}", used)).toBe(":root, .x1{}");
	});

	it("leaves out what the theme only says again", () => {
		const base = ":root, .x1{--a:1px;--b:2px;--c: 3px}";
		expect(withoutRepeats(":scope{--a:1px;--b:4px;--c:3px;--d:5px}", base)).toBe(
			":scope{--b:4px;--d:5px}",
		);
		// The second time it takes back what the first has changed.
		const twice = ":scope{--a:9px}.y{--a:1px}";
		expect(withoutRepeats(twice, base)).toBe(twice);
	});

	it("leaves out an animation nobody runs, and keeps every other", async () => {
		const css = await purgeAstryx(library, code);
		const names = [...css.matchAll(/@keyframes ([\w-]+)/gu)].map(([, name = ""]) => name);
		expect(names).not.toHaveLength(0);
		for (const name of names) {
			expect(css.split(name).length, name).toBeGreaterThan(2);
		}
		const run = [...css.matchAll(/animation-name:\s*(x[\w-]+)/gu)].map(([, name = ""]) => name);
		expect(names).toStrictEqual(expect.arrayContaining(run));
	});

	it("never touches a rule that is not an atom: tokens, resets and named classes", async () => {
		const kept = ":root{--color-text:red}.astryx-anything{color:red}@layer reset{a{color:red}}";
		await expect(purgeAstryx(kept, code)).resolves.toBe(kept);
	});
});
