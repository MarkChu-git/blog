import { createHmac } from "node:crypto";

import { describe, expect, it, vi } from "vite-plus/test";

import { POST as answer } from "../../src/pages/api/inkstone";

const BODY = JSON.stringify({ event: "publish", post: { id: "1", slug: "a", url: null } });

async function call(key: string, enabled = true) {
	const invalidate = vi.fn<(what: { tags: string[] }) => Promise<void>>(() => Promise.resolve());
	const signature = createHmac("sha256", key).update(BODY).digest("hex");
	const request = new Request("https://site.test/api/inkstone", {
		method: "POST",
		body: BODY,
		headers: { "X-Inkstone-Signature": `sha256=${signature}` },
	});
	const cache = { enabled, invalidate };
	const response = await answer({ request, cache } as unknown as Parameters<typeof answer>[0]);
	return { response, invalidate };
}

describe("when something is published", () => {
	it.each(["blog", "notes", "docs"])("the pages that show %s are made anew", async (space) => {
		const { response, invalidate } = await call(`key-of-${space}`);
		expect(response.status).toBe(200);
		expect(invalidate).toHaveBeenCalledExactlyOnceWith({ tags: [space] });
	});

	it("nothing is cleared for somebody else", async () => {
		const { response, invalidate } = await call("guess");
		expect(response.status).toBe(401);
		expect(invalidate).not.toHaveBeenCalled();
	});

	it("there is nothing to clear where nothing is kept", async () => {
		const { response, invalidate } = await call("key-of-blog", false);
		expect(response.status).toBe(200);
		expect(invalidate).not.toHaveBeenCalled();
	});
});
