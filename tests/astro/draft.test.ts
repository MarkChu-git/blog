import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import DraftPage from "../../src/pages/draft/[space]/[key].astro";
import { postOf, pretendInkstone } from "../support/inkstone";
import { renderPage } from "./support/render";

const draft = postOf("draft", {
	texts: { en: { title: "Not yet", html: "<p>Half a sentence</p>" } },
	release: undefined,
});

const open = (space: string, key: string) =>
	renderPage(DraftPage, { path: `/draft/${space}/${key}`, params: { space, key } });

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("a draft", () => {
	it.each(["blog", "notes", "docs"])("of %s is shown at its key", async (space) => {
		pretendInkstone({ blog: [], notes: [], docs: [] }, { secret: draft });
		const { response, html } = await open(space, "secret");
		expect(response.status).toBe(200);
		expect(html).toContain("Half a sentence");
		expect(html).toMatch(/<meta name="robots" content="noindex/u);
	});

	it("is kept nowhere, framed by Inkstone alone, and its address is told to nobody", async () => {
		pretendInkstone({ blog: [] }, { secret: draft });
		const { response } = await open("blog", "secret");
		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
		expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
		expect(response.headers.get("Content-Security-Policy")).toContain(
			"frame-ancestors https://ink.test",
		);
	});

	it.each([
		["blog", "another"],
		["nowhere", "secret"],
	])("is not there at /%s/%s", async (space, key) => {
		pretendInkstone({ blog: [] }, { secret: draft });
		const { response } = await open(space, key);
		expect(response.status).toBe(404);
	});
});
