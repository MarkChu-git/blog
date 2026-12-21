import { EmDashWorker, PluginBridge as PackageBridge } from "@emdash-cms/cloudflare/worker";
import { env, exports, WorkerEntrypoint } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

import worker, * as entry from "../../src/worker";

describe("src/worker.ts module shape", () => {
	it("exports exactly a default handler and the PluginBridge class", () => {
		expect(Object.keys(entry).toSorted()).toStrictEqual(["PluginBridge", "default"]);
	});

	it("re-exports the very PluginBridge class the sandbox binding is written against", () => {
		expect(entry.PluginBridge).toBe(PackageBridge);
	});

	it("makes PluginBridge a WorkerEntrypoint so the loader can bind to it", () => {
		expect(entry.PluginBridge.prototype).toBeInstanceOf(WorkerEntrypoint);
	});

	it("gives PluginBridge the RPC surface plugins call into", () => {
		const methods = Object.getOwnPropertyNames(entry.PluginBridge.prototype).filter(
			(n) => n !== "constructor",
		);
		expect(methods.length).toBeGreaterThan(0);
		for (const method of ["kvGet", "kvSet", "contentGet"]) {
			expect(methods).toContain(method);
		}
	});

	it("default export is an object-style handler with fetch and scheduled", () => {
		expect(Reflect.get(worker, "fetch")).toBeTypeOf("function");
		expect(Reflect.get(worker, "scheduled")).toBeTypeOf("function");
	});

	it("is a plain object rather than a class, matching Astro's adapter contract", () => {
		expect(worker).toBeTypeOf("object");
		expect(Object.getPrototypeOf(worker)).toBe(Object.prototype);
	});

	it("does not export a Durable Object the config does not declare", () => {
		expect(Object.keys(entry)).not.toContain("EmDashRoom");
	});
});

describe("emDashWorker (opt-in alternative entrypoint)", () => {
	it("extends WorkerEntrypoint", () => {
		expect(EmDashWorker.prototype).toBeInstanceOf(WorkerEntrypoint);
	});

	it("offers fetch, scheduled and the cache-invalidation RPC", () => {
		for (const method of ["fetch", "scheduled", "emdashInvalidateCache"]) {
			expect(EmDashWorker.prototype[method as keyof EmDashWorker]).toBeTypeOf("function");
		}
	});
});

describe("runtime environment", () => {
	it("binds exactly the resources cloudflare.config.ts declares", () => {
		expect("DB" in env).toBe(true);
		expect("MEDIA" in env).toBe(true);
		expect("LOADER" in env).toBe(true);
	});

	it("does not bind room Durable Objects, so co-editing upgrades fall through to Astro", () => {
		expect("EMDASH_ROOMS" in env).toBe(false);
	});

	it("exposes the worker's named exports as loopback stubs", () => {
		expect(Object.keys(exports)).toContain("PluginBridge");
		expect(Object.keys(exports)).toContain("default");
	});

	it("runs with Node.js compatibility enabled", async () => {
		const { Buffer } = await import("node:buffer");
		expect(Buffer.from("emdash").toString("base64")).toBe("ZW1kYXNo");
		const { createHash } = await import("node:crypto");
		expect(createHash("sha256").update("a").digest("hex")).toHaveLength(64);
	});

	it("has Web Crypto, streams and URL available", async () => {
		const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("a"));
		expect(digest.byteLength).toBe(32);
		expect(new URL("../x", "https://a.test/b/c").href).toBe("https://a.test/x");
		expect(ReadableStream).toBeTypeOf("function");
		expect(WebSocketPair).toBeTypeOf("function");
	});
});
