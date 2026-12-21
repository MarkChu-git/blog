import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { siteConfig } from "../../src/site.config";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const cloudflare = read("cloudflare.config.ts");

/** The three names cloudflare.config.ts gives its Worker, database and bucket, in that order. */
function cloudflareNames(): { worker: string; database: string; bucket: string } {
	const worker = /worker: \{\s*name: "([^"]+)"/u.exec(cloudflare)?.[1] ?? "";
	const database = /bindings\.d1\(\{\s*name: "([^"]+)"/u.exec(cloudflare)?.[1] ?? "";
	const bucket = /bindings\.r2\(\{\s*name: "([^"]+)"/u.exec(cloudflare)?.[1] ?? "";
	return { worker, database, bucket };
}

describe("the Cloudflare names a fork renames", () => {
	it("names the package after the Worker, so a fork renames both together", () => {
		const pkg = JSON.parse(read("package.json")) as { name: string };
		expect(pkg.name).toBe(cloudflareNames().worker);
	});

	it.each(Object.entries(cloudflareNames()))(
		"%s name is a valid Cloudflare resource name",
		(_k, name) => {
			// Lowercase letters, digits and dashes; no leading or trailing dash; at most 63 characters.
			expect(name).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u);
		},
	);

	it("gives the database and the bucket different names", () => {
		const { database, bucket } = cloudflareNames();
		expect(database).not.toBe(bucket);
	});

	it("imports nothing local: the dev server cannot load a module this file also imports", () => {
		expect(cloudflare).not.toMatch(/(?:from|import)\s*\(?\s*["'](?:\.{1,2}\/|src\/)/u);
	});
});

describe("src/site.config.ts", () => {
	it("has a non-empty fallback title and tagline", () => {
		expect(siteConfig.fallbackTitle.trim()).not.toBe("");
		expect(siteConfig.fallbackTagline.trim()).not.toBe("");
	});

	it("keeps the seed's site title in step with the fallback", () => {
		const seed = JSON.parse(read("seed/seed.json")) as { settings: { title: string } };
		expect(seed.settings.title).toBe(siteConfig.fallbackTitle);
	});

	it("gives the credit link an https URL and a label, or none at all", () => {
		if (siteConfig.credit === null) {
			return;
		}
		expect(siteConfig.credit.label.trim()).not.toBe("");
		expect(new URL(siteConfig.credit.href).protocol).toBe("https:");
	});
});
