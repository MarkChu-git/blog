import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import worker from "../../src/worker";
import { astroCalls } from "./stubs/astro-handler";

/** What reaches a Worker comes from outside, which its type says and a test cannot. */
const incoming = (path: string, init?: RequestInit) =>
	new Request(`https://site.test${path}`, init) as Parameters<typeof worker.fetch>[0];

async function answer(path: string, init?: RequestInit) {
	const ctx = createExecutionContext();
	const response = await worker.fetch(incoming(path, init), env, ctx);
	await waitOnExecutionContext(ctx);
	return response;
}

beforeEach(() => {
	astroCalls.length = 0;
});

describe("fetch routing to the Astro handler", () => {
	it.each([
		"/",
		"/posts",
		"/posts/hello-world",
		"/search?q=astro",
		"/rss.xml",
		"/category/notes",
		"/_image?href=a",
	])("delegates %s to Astro", async (path) => {
		const res = await answer(path);
		await expect(res.text()).resolves.toBe(`astro:${path.split("?")[0]}`);
	});

	it("passes the original request, bindings and execution context to Astro", async () => {
		const request = incoming("/posts");
		const ctx = createExecutionContext();
		await worker.fetch(request, env, ctx);
		expect(astroCalls).toHaveLength(1);
		expect(astroCalls[0]?.request).toBe(request);
		expect(astroCalls[0]?.env).toBe(env);
		expect(astroCalls[0]?.ctx).toBe(ctx);
	});

	it("rejects non-GET methods on public pages with 405 and never reaches Astro", async () => {
		const before = astroCalls.length;
		for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
			const res = await answer("/posts/hello", { method, body: "{}" });
			expect(res.status).toBe(405);
			expect(res.headers.get("Allow")).toBe("GET, HEAD, OPTIONS");
		}
		expect(astroCalls).toHaveLength(before);
	});

	it("lets Inkstone say that something was published, and at that address only", async () => {
		const call = { method: "POST", body: "{}" };
		await expect(answer("/api/inkstone", call)).resolves.toHaveProperty("status", 200);
		await expect(answer("/api/inkstone/x", call)).resolves.toHaveProperty("status", 405);
		await expect(answer("/api", call)).resolves.toHaveProperty("status", 405);
		expect(astroCalls.map((c) => c.request.method)).toStrictEqual(["POST"]);
	});

	it("adds the security headers to what Astro answers", async () => {
		const page = await answer("/posts");
		expect(page.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'self'");
		expect(page.headers.has("Cross-Origin-Opener-Policy")).toBe(false);
		expect(page.headers.get("Strict-Transport-Security")).toContain("max-age=");
	});

	it("does not add them to a refused method", async () => {
		const res = await answer("/posts", { method: "POST", body: "{}" });
		expect(res.status).toBe(405);
		expect(res.headers.has("Content-Security-Policy")).toBe(false);
	});

	it("handles many concurrent requests independently", async () => {
		const paths = Array.from({ length: 30 }, (_, i) => `/posts/p${i}`);
		const bodies = await Promise.all(paths.map((p) => answer(p).then((r) => r.text())));
		expect(bodies).toStrictEqual(paths.map((p) => `astro:${p}`));
	});
});
