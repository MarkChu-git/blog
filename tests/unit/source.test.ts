import { createHmac } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { changedSpace, draftOf, listOf, oneOf, textsOf } from "../../src/inkstone/source";
import { env } from "../support/cloudflare";
import { postOf, pretendInkstone } from "../support/inkstone";

afterEach(() => {
	vi.unstubAllGlobals();
	env.INKSTONE_KEY = "key-of-blog";
});

describe("a question to Inkstone", () => {
	it("goes to the space by its key, and says what is drawn here", async () => {
		const asked = pretendInkstone({ blog: [postOf("a")], docs: [postOf("b")] });
		await expect(listOf("docs")).resolves.toMatchObject([{ slug: "b" }]);
		expect(asked).toMatchObject([{ space: "docs", path: "posts" }]);
		expect(asked[0]?.query.get("draws")).toBe("cards,film");
		expect(asked[0]?.query.has("brief")).toBe(true);
	});

	it("asks for the texts only where they are read", async () => {
		const asked = pretendInkstone({ notes: [] });
		await textsOf("notes");
		expect(asked[0]?.query.has("brief")).toBe(false);
	});

	it("asks for nothing but what is drawn here where it wants all there is", async () => {
		const asked = pretendInkstone({ blog: [postOf("a")] }, { k: postOf("a") });
		await textsOf("blog");
		await oneOf("blog", "a");
		await draftOf("blog", "k");
		expect(asked.map(({ query }) => query.toString())).toStrictEqual(
			// One entry also says whether agents may have it as Markdown.
			["draws=cards%2Cfilm", "draws=cards%2Cfilm&clean=", "draws=cards%2Cfilm"],
		);
	});

	it("says which key is missing instead of asking without one", async () => {
		pretendInkstone({});
		env.INKSTONE_KEY = undefined;
		await expect(listOf("blog")).rejects.toThrow("INKSTONE_KEY is not set");
	});

	it("fails when Inkstone does: a page that says there is nothing would be kept for a day", async () => {
		vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 503 })));
		await expect(listOf("blog")).rejects.toThrow("503");
		await expect(oneOf("blog", "a")).rejects.toThrow("503");
		vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));
		await expect(listOf("blog")).rejects.toThrow("There is no Inkstone at https://ink.test");
	});
});

describe("one entry", () => {
	it("is found by its slug and by one it had before, and is nothing by its id", async () => {
		pretendInkstone({ blog: [postOf("new", { former: ["old"] })] });
		await expect(oneOf("blog", "new")).resolves.toMatchObject({ slug: "new" });
		await expect(oneOf("blog", "old")).resolves.toMatchObject({ slug: "new" });
		await expect(oneOf("blog", "id-of-new")).resolves.toBeNull();
		await expect(oneOf("blog", "nothing")).resolves.toBeNull();
	});

	it("is nothing by its id either where it never had another slug", async () => {
		pretendInkstone({ blog: [{ ...postOf("new"), former: undefined }] });
		await expect(oneOf("blog", "new")).resolves.toMatchObject({ slug: "new" });
		await expect(oneOf("blog", "id-of-new")).resolves.toBeNull();
	});

	it("cannot be asked for by a path that leads somewhere else", async () => {
		const asked = pretendInkstone({ blog: [] });
		await oneOf("blog", "../drafts/x?draws=");
		expect(asked[0]?.path).toBe("posts/..%2Fdrafts%2Fx%3Fdraws%3D");
	});

	it("is there as it is being written, for who has its key", async () => {
		pretendInkstone({}, { k: postOf("draft") });
		await expect(draftOf("blog", "k")).resolves.toMatchObject({ slug: "draft" });
		await expect(draftOf("blog", "other")).resolves.toBeNull();
	});
});

describe("a call from Inkstone", () => {
	const body = JSON.stringify({ event: "publish", post: { id: "1", slug: "a", url: null } });
	const call = (signature?: string, said = body) =>
		new Request("https://site.test/api/inkstone", {
			method: "POST",
			body: said,
			headers: signature === undefined ? {} : { "X-Inkstone-Signature": signature },
		});
	const signed = (key: string) => `sha256=${createHmac("sha256", key).update(body).digest("hex")}`;

	it.each(["blog", "notes", "docs"] as const)("is known by the key of %s", async (space) => {
		await expect(changedSpace(call(signed(`key-of-${space}`)))).resolves.toBe(space);
	});

	it("is nobody's without a signature, with another key, or with another text", async () => {
		await expect(changedSpace(call())).resolves.toBeNull();
		await expect(changedSpace(call("sha256=00"))).resolves.toBeNull();
		await expect(changedSpace(call(signed("another")))).resolves.toBeNull();
		await expect(changedSpace(call(signed("key-of-blog"), `${body} `))).resolves.toBeNull();
	});
});
