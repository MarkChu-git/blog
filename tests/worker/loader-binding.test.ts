import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

const COMPAT = "2026-02-24";

function dynamicWorker(source: string, extra: Record<string, unknown> = {}) {
	return env.LOADER.load({
		compatibilityDate: COMPAT,
		mainModule: "index.js",
		modules: { "index.js": source },
		globalOutbound: null,
		...extra,
	});
}

/** A worker whose only state is a request counter, to tell isolates apart. */
function counterWorker() {
	return {
		compatibilityDate: COMPAT,
		mainModule: "index.js",
		modules: { "index.js": "let n = 0; export default { fetch: () => new Response(String(++n)) }" },
		globalOutbound: null,
	};
}

function call(source: string, path = "/", init?: RequestInit): Promise<Response> {
	return dynamicWorker(source).getEntrypoint().fetch(`http://dynamic.test${path}`, init);
}

describe("worker Loader binding (LOADER)", () => {
	it("exposes get() and load()", () => {
		expect(Object.keys(Object.getPrototypeOf(env.LOADER) as object).toSorted()).toStrictEqual([
			"get",
			"load",
		]);
	});

	it("runs code supplied at runtime and returns its response", async () => {
		const res = await call("export default { fetch: () => new Response('hello from sandbox') }");
		await expect(res.text()).resolves.toBe("hello from sandbox");
	});

	it("passes the request path and method through", async () => {
		const res = await call(
			"export default { fetch: (r) => Response.json({ path: new URL(r.url).pathname, method: r.method }) }",
			"/a/b",
			{ method: "POST" },
		);
		await expect(res.json()).resolves.toStrictEqual({ path: "/a/b", method: "POST" });
	});

	it("passes the request body through", async () => {
		const res = await call(
			"export default { fetch: async (r) => new Response((await r.text()).toUpperCase()) }",
			"/",
			{
				method: "POST",
				body: "quiet",
			},
		);
		await expect(res.text()).resolves.toBe("QUIET");
	});

	it("can import its own additional modules", async () => {
		const worker = env.LOADER.load({
			compatibilityDate: COMPAT,
			mainModule: "index.js",
			modules: {
				"index.js":
					"import { greet } from './greet.js'; export default { fetch: () => new Response(greet('x')) }",
				"greet.js": "export const greet = (n) => 'hi ' + n;",
			},
			globalOutbound: null,
		});
		const res = await worker.getEntrypoint().fetch("http://x/");
		await expect(res.text()).resolves.toBe("hi x");
	});

	it("blocks outbound network when globalOutbound is null", async () => {
		const res = await call(
			"export default { fetch: async () => { try { await fetch('https://example.com'); return new Response('reached'); } catch (e) { return new Response('blocked', { status: 502 }); } } }",
		);
		expect(res.status).toBe(502);
		await expect(res.text()).resolves.toBe("blocked");
	});

	it("does not share globals between separate dynamic workers", async () => {
		const source = "let n = 0; export default { fetch: () => new Response(String(++n)) }";
		const a = dynamicWorker(source).getEntrypoint();
		const b = dynamicWorker(source).getEntrypoint();
		const [fromA, fromB] = [await a.fetch("http://x/"), await b.fetch("http://x/")];
		await expect(fromA.text()).resolves.toBe("1");
		await expect(fromB.text()).resolves.toBe("1");
	});

	it("reuses the same isolate for the same id via get()", async () => {
		const id = `shared-${crypto.randomUUID()}`;
		const first = env.LOADER.get(id, counterWorker).getEntrypoint();
		const second = env.LOADER.get(id, counterWorker).getEntrypoint();
		const fromFirst = await first.fetch("http://x/");
		await expect(fromFirst.text()).resolves.toBe("1");
		const fromSecond = await second.fetch("http://x/");
		await expect(fromSecond.text()).resolves.toBe("2");
	});

	it("surfaces errors thrown by the sandboxed code", async () => {
		const worker = dynamicWorker(
			"export default { fetch: () => { throw new Error('boom'); } }",
		).getEntrypoint();
		await expect(worker.fetch("http://x/")).rejects.toThrow(/boom/u);
	});

	it("rejects a module that does not parse", async () => {
		const worker = dynamicWorker("export default {{{").getEntrypoint();
		await expect(worker.fetch("http://x/")).rejects.toThrow(/./u);
	});

	it("hands the sandbox only the bindings it is given", async () => {
		const worker = dynamicWorker(
			"export default { fetch: (r, env) => Response.json({ keys: Object.keys(env).toSorted() }) }",
			{ env: { GREETING: "hello" } },
		).getEntrypoint();
		const res = await worker.fetch("http://x/");
		await expect(res.json()).resolves.toStrictEqual({ keys: ["GREETING"] });
	});

	it("handles many sandboxes concurrently", async () => {
		const results = await Promise.all(
			Array.from({ length: 20 }, (_, i) =>
				call(`export default { fetch: () => new Response('n${i}') }`).then((r) => r.text()),
			),
		);
		expect(results).toStrictEqual(Array.from({ length: 20 }, (_, i) => `n${i}`));
	});
});
