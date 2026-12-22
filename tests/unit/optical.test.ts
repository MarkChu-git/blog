import { describe, expect, it } from "vite-plus/test";

import { hangTitle } from "../../src/ui/optical";

const nudge = (title: unknown) =>
	Number(hangTitle(title)?.marginInlineStart.replace("em", "") ?? 0);

describe("hangTitle", () => {
	it("pulls a stem back further than a bowl, and a bowl further than a diagonal", () => {
		expect(nudge("Docs")).toBeLessThan(nudge("Series"));
		expect(nudge("Series")).toBeLessThan(nudge("Archive"));
		expect(nudge("Archive")).toBe(0);
	});

	it("knows Chinese characters and figures", () => {
		expect(nudge("专题")).toBeLessThan(0);
		expect(nudge("2026")).toBeLessThan(0);
	});

	it("leaves alone what is not text, or starts with a mark", () => {
		expect(hangTitle(null)).toBeUndefined();
		expect(hangTitle("“Quoted”")).toBeUndefined();
	});
});
