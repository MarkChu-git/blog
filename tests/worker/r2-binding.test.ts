import { createStorage } from "@emdash-cms/cloudflare/storage/r2";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";

let counter = 0;
const key = (prefix = "t") => `${prefix}/${++counter}-${crypto.randomUUID()}`;

function conditionalGet(k: string, onlyIf: R2Conditional) {
	return env.MEDIA.get(k, { onlyIf });
}

describe("the R2 binding (MEDIA)", () => {
	it("stores and returns an object body byte for byte", async () => {
		const k = key();
		const bytes = new Uint8Array([0, 1, 2, 254, 255]);
		await env.MEDIA.put(k, bytes);
		const object = await env.MEDIA.get(k);
		expect(new Uint8Array((await object?.arrayBuffer()) ?? new ArrayBuffer(0))).toStrictEqual(
			bytes,
		);
	});

	it("returns null for a missing key", async () => {
		await expect(env.MEDIA.get(key("missing"))).resolves.toBeNull();
		await expect(env.MEDIA.head(key("missing"))).resolves.toBeNull();
	});

	it("keeps http and custom metadata", async () => {
		const k = key();
		await env.MEDIA.put(k, "hello", {
			httpMetadata: { contentType: "text/plain", cacheControl: "public, max-age=60" },
			customMetadata: { alt: "greeting" },
		});
		const head = await env.MEDIA.head(k);
		expect(head?.size).toBe(5);
		expect(head?.httpMetadata?.contentType).toBe("text/plain");
		expect(head?.httpMetadata?.cacheControl).toBe("public, max-age=60");
		expect(head?.customMetadata).toStrictEqual({ alt: "greeting" });
	});

	it("exposes an etag that changes when the content changes", async () => {
		const k = key();
		const a = await env.MEDIA.put(k, "one");
		const b = await env.MEDIA.put(k, "two");
		expect(a?.etag).not.toBe(b?.etag);
		const current = await env.MEDIA.get(k);
		expect(current?.etag).toBe(b?.etag);
	});

	it("overwrites an existing key", async () => {
		const k = key();
		await env.MEDIA.put(k, "first");
		await env.MEDIA.put(k, "second");
		const object = await env.MEDIA.get(k);
		await expect(object?.text()).resolves.toBe("second");
	});

	it("serves byte ranges", async () => {
		const k = key();
		await env.MEDIA.put(k, "0123456789");
		const part = await env.MEDIA.get(k, { range: { offset: 2, length: 4 } });
		await expect(part?.text()).resolves.toBe("2345");
	});

	it("deletes one key or many", async () => {
		const [a, b, c] = [key(), key(), key()];
		await Promise.all([a, b, c].map((k) => env.MEDIA.put(k, "x")));
		await env.MEDIA.delete(a);
		await env.MEDIA.delete([b, c]);
		for (const k of [a, b, c]) {
			await expect(env.MEDIA.head(k)).resolves.toBeNull();
		}
	});

	it("treats deleting a missing key as a no-op", async () => {
		await expect(env.MEDIA.delete(key("never"))).resolves.toBeUndefined();
	});

	it("lists by prefix and paginates with a cursor", async () => {
		const prefix = `list-${crypto.randomUUID()}/`;
		await Promise.all(
			Array.from({ length: 5 }, (_, i) => env.MEDIA.put(`${prefix}${i}`, String(i))),
		);
		const first = await env.MEDIA.list({ prefix, limit: 2 });
		expect(first.objects).toHaveLength(2);
		expect(first.truncated).toBe(true);
		const rest: string[] = first.objects.map((o) => o.key);
		let cursor = first.truncated ? first.cursor : undefined;
		while (cursor) {
			const page = await env.MEDIA.list({ prefix, limit: 2, cursor });
			rest.push(...page.objects.map((o) => o.key));
			cursor = page.truncated ? page.cursor : undefined;
		}
		expect(rest).toStrictEqual([0, 1, 2, 3, 4].map((i) => `${prefix}${i}`));
	});

	it("groups keys into delimited prefixes", async () => {
		const root = `dir-${crypto.randomUUID()}/`;
		await env.MEDIA.put(`${root}a/one`, "1");
		await env.MEDIA.put(`${root}b/two`, "2");
		await env.MEDIA.put(`${root}top`, "3");
		const listing = await env.MEDIA.list({ prefix: root, delimiter: "/" });
		expect(listing.delimitedPrefixes).toStrictEqual([`${root}a/`, `${root}b/`]);
		expect(listing.objects.map((o) => o.key)).toStrictEqual([`${root}top`]);
	});

	it("supports conditional gets with onlyIf", async () => {
		const k = key();
		const stored = await env.MEDIA.put(k, "payload");
		const etag = stored?.etag ?? "";
		const unchanged = await conditionalGet(k, { etagDoesNotMatch: etag });
		expect(unchanged).not.toBeNull();
		expect(unchanged !== null && "body" in unchanged).toBe(false);
		const changed = await conditionalGet(k, { etagMatches: etag });
		expect(changed !== null && "body" in changed).toBe(true);
	});

	it("stores a ReadableStream body", async () => {
		const k = key();
		const body = new Response("streamed body").body;
		if (!body) {
			throw new Error("no body");
		}
		await env.MEDIA.put(k, body, { httpMetadata: { contentType: "text/plain" } });
		const object = await env.MEDIA.get(k);
		await expect(object?.text()).resolves.toBe("streamed body");
	});
});

describe("the EmDash R2 storage adapter", () => {
	const storage = createStorage({ binding: "MEDIA" });

	it("uploads and downloads content with its type", async () => {
		const k = key("adapter");
		const result = await storage.upload({
			key: k,
			body: new TextEncoder().encode("hi"),
			contentType: "text/plain",
		});
		expect(result.key).toBe(k);
		const download = await storage.download(k);
		expect(download.contentType).toBe("text/plain");
		expect(download.size).toBe(2);
	});

	it("reports existence before and after delete", async () => {
		const k = key("adapter");
		await expect(storage.exists(k)).resolves.toBe(false);
		await storage.upload({
			key: k,
			body: new Uint8Array([1]),
			contentType: "application/octet-stream",
		});
		await expect(storage.exists(k)).resolves.toBe(true);
		await storage.delete(k);
		await expect(storage.exists(k)).resolves.toBe(false);
	});

	it("lists uploaded keys by prefix", async () => {
		const prefix = `adapter-list-${crypto.randomUUID()}/`;
		for (const name of ["a", "b"]) {
			await storage.upload({
				key: `${prefix}${name}`,
				body: new Uint8Array([1]),
				contentType: "image/png",
			});
		}
		const listing = await storage.list({ prefix });
		expect(listing.files.map((f) => f.key).toSorted()).toStrictEqual([`${prefix}a`, `${prefix}b`]);
	});

	it("writes to the same bucket the raw binding reads", async () => {
		const k = key("adapter");
		await storage.upload({
			key: k,
			body: new TextEncoder().encode("shared"),
			contentType: "text/plain",
		});
		const object = await env.MEDIA.get(k);
		await expect(object?.text()).resolves.toBe("shared");
	});

	it("builds a public URL that contains the key", () => {
		expect(storage.getPublicUrl("media/photo.png")).toContain("media/photo.png");
	});
});
