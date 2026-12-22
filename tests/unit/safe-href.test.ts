import { describe, expect, it } from "vite-plus/test";

import { safeHref } from "../../src/utils/safe-href";

/** Built from parts so the literal scheme never appears in source. */
const proto = ["java", "script:"].join("");

describe("safeHref", () => {
	it("keeps http(s), mailto, tel, root-relative and fragment links unchanged", () => {
		const kept = [
			"https://example.com",
			"http://example.com/a?b=c#d",
			"https://example.com/caf%C3%A9",
			"mailto:ada@example.com",
			"tel:+15551234567",
			"/series/emdash-from-scratch",
			"/",
			"#section",
			"https://github.com/emdash-cms/emdash",
		];
		for (const value of kept) {
			expect(safeHref(value), `[${value}]`).toBe(value);
		}
	});

	it("drops script-capable, exotic, protocol-relative and bare-relative links", () => {
		const dropped = [
			`${proto}alert(1)`,
			`${proto.toUpperCase()}alert(1)`,
			`\t${proto}alert(1)`,
			"  data:text/html,<script>alert(1)</script>",
			"vbscript:msgbox(1)",
			"ftp://example.com/file",
			"//evil.example.com/path",
			"relative/path",
			"?q=1",
		];
		for (const value of dropped) {
			expect(safeHref(value), `[${JSON.stringify(value)}]`).toBeUndefined();
		}
	});

	it("drops empty values", () => {
		for (const value of [null, undefined, "", "   "]) {
			expect(safeHref(value), `[${JSON.stringify(value)}]`).toBeUndefined();
		}
	});
});
