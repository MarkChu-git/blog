import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { GET as answer } from "../../src/pages/api/health";
import { env } from "../support/cloudflare";
import { postOf, pretendInkstone } from "../support/inkstone";

const ask = async () => {
	const response = await answer({} as Parameters<typeof answer>[0]);
	return { response, said: await response.json<unknown>() };
};

afterEach(() => {
	vi.unstubAllGlobals();
	env.INKSTONE_NOTES_KEY = "key-of-notes";
});

describe("the health of the site", () => {
	it("is good when every space can be read, also one with nothing in it", async () => {
		const asked = pretendInkstone({ blog: [postOf("a")], notes: [], docs: [] });
		const { response, said } = await ask();
		expect(response.status).toBe(200);
		expect(said).toStrictEqual({ status: "ok", spaces: { blog: "ok", notes: "ok", docs: "ok" } });
		expect(asked.map(({ space }) => space)).toStrictEqual(["blog", "notes", "docs"]);
	});

	it("is bad when Inkstone is away, and says no more than that", async () => {
		vi.stubGlobal("fetch", () => Promise.reject(new Error("connect ECONNREFUSED ink.test")));
		const { response, said } = await ask();
		expect(response.status).toBe(503);
		expect(said).toStrictEqual({
			status: "down",
			spaces: { blog: "down", notes: "down", docs: "down" },
		});
	});

	it("names the one space that has no key", async () => {
		pretendInkstone({ blog: [], notes: [], docs: [] });
		env.INKSTONE_NOTES_KEY = undefined;
		const { response, said } = await ask();
		expect(response.status).toBe(503);
		expect(said).toMatchObject({ spaces: { blog: "ok", notes: "down", docs: "ok" } });
	});

	it("is asked for anew each time", async () => {
		pretendInkstone({ blog: [], notes: [], docs: [] });
		const { response } = await ask();
		expect(response.headers.get("Cache-Control")).toBe("no-store");
	});
});
