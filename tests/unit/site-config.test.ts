import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { LOCALES } from "../../src/i18n/locale";
import { pageStrings } from "../../src/i18n/page";
import { siteConfig } from "../../src/site.config";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const cloudflare = read("cloudflare.config.ts");

const worker = /worker: \{\s*name: "([^"]+)"/u.exec(cloudflare)?.[1] ?? "";

describe("the Cloudflare name a fork changes", () => {
	it("names the package after the Worker, so a fork renames both together", () => {
		const pkg = JSON.parse(read("package.json")) as { name: string };
		expect(pkg.name).toBe(worker);
	});

	it("is a valid name for a Worker", () => {
		// Lowercase letters, digits and dashes; no leading or trailing dash; at most 63 characters.
		expect(worker).toMatch(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u);
	});

	it("imports nothing local: the dev server cannot load a module this file also imports", () => {
		expect(cloudflare).not.toMatch(/(?:from|import)\s*\(?\s*["'](?:\.{1,2}\/|src\/)/u);
	});
});

describe("src/site.config.ts", () => {
	it("has a title, and a sentence in each language", () => {
		expect(siteConfig.title.trim()).not.toBe("");
		for (const locale of LOCALES) {
			expect(siteConfig.tagline[locale].trim(), locale).not.toBe("");
		}
	});

	it("has a name in each language for everything in the menu", () => {
		for (const path of siteConfig.menu) {
			for (const locale of LOCALES) {
				expect(pageStrings[locale].menu[path], `${locale} ${path}`).toMatch(/\S/u);
			}
		}
	});

	it("is written in an Inkstone that is reached encrypted, by its bare address", () => {
		const { protocol, origin } = new URL(siteConfig.inkstone);
		expect(protocol).toBe("https:");
		expect(siteConfig.inkstone).toBe(origin);
	});

	it("gives the credit link an https URL and a label, or none at all", () => {
		if (siteConfig.credit === null) {
			return;
		}
		expect(siteConfig.credit.label.trim()).not.toBe("");
		expect(new URL(siteConfig.credit.href).protocol).toBe("https:");
	});
});
