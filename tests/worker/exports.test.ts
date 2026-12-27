import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

import * as entry from "../../src/worker";

describe("src/worker.ts", () => {
	it("is one handler and nothing else: no database, no schedule, no class of its own", () => {
		expect(Object.keys(entry)).toStrictEqual(["default"]);
		expect(Object.keys(entry.default)).toStrictEqual(["fetch"]);
	});
});

describe("runtime environment", () => {
	it("binds what cloudflare.config.ts declares, and no storage", () => {
		expect("IMAGES" in env).toBe(true);
		for (const name of ["DB", "MEDIA", "LOADER"]) {
			expect(name in env, name).toBe(false);
		}
	});

	it("runs with Node.js compatibility enabled", async () => {
		const { createHash } = await import("node:crypto");
		expect(createHash("sha256").update("a").digest("hex")).toHaveLength(64);
	});

	it("has Web Crypto, streams and URL available", async () => {
		const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("a"));
		expect(digest.byteLength).toBe(32);
		expect(new URL("../x", "https://a.test/b/c").href).toBe("https://a.test/x");
		expect(ReadableStream).toBeTypeOf("function");
	});
});
