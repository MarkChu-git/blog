import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { PKG } from "./helpers/pkg";

const read = (file: string) => readFileSync(fromRoot(file), "utf8");
const README = read("README.md");
const NOTICES = read("THIRD_PARTY_NOTICES.md");
const VENDOR_DIR = "src/ui/vendor/reactbits";

describe("the README", () => {
	it("only tells people to run scripts that exist", () => {
		const commands = [...README.matchAll(/bun run ([\w:-]+)/gu)].map((m) => m[1]);
		expect(commands.length).toBeGreaterThan(5);
		for (const command of new Set(commands)) {
			expect(Object.keys(PKG.scripts), command).toContain(command);
		}
	});

	it("links only to files and folders that exist", () => {
		const links = [...README.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/gu)]
			.map((m) => m[1] ?? "")
			.filter((link) => !/^[a-z]+:/u.test(link));
		expect(links.length).toBeGreaterThan(5);
		for (const link of links) {
			expect(existsSync(fromRoot(link)), link).toBe(true);
		}
	});

	it("names the files a fork edits", () => {
		for (const file of [
			"src/site.config.ts",
			"seed/seed.json",
			"src/ui/theme/linear.ts",
			"astro.config.ts",
			"cloudflare.config.ts",
		]) {
			expect(README, file).toContain(file);
			expect(existsSync(fromRoot(file)), file).toBe(true);
		}
	});

	it("says how to authenticate before the first deploy, with a command that exists", () => {
		expect(README).toContain("cf auth login");
		expect(README).toContain("CLOUDFLARE_API_TOKEN");
	});

	it("warns about the vendored components' licence", () => {
		expect(README).toMatch(/Commons Clause/u);
		expect(README).toContain("THIRD_PARTY_NOTICES.md");
	});
});

describe("licensing files", () => {
	it("has an Apache-2.0 LICENSE that matches package.json", () => {
		expect(read("LICENSE")).toMatch(/Apache License\s+Version 2\.0, January 2004/u);
		expect((JSON.parse(read("package.json")) as { license?: string }).license).toBe("Apache-2.0");
	});

	it("keeps the NOTICE file Apache-2.0 asks for, pointing at the third-party notices", () => {
		const notice = read("NOTICE");
		expect(notice).toMatch(/Copyright 20\d\d /u);
		expect(notice).toContain("THIRD_PARTY_NOTICES.md");
		expect(notice).toContain(VENDOR_DIR);
	});

	it("lists every vendored React Bits component, and only those that exist", () => {
		const vendored = readdirSync(fromRoot(VENDOR_DIR))
			.filter((file) => file.endsWith(".tsx"))
			.map((file) => path.basename(file, ".tsx"));
		expect(vendored.length).toBeGreaterThan(0);
		for (const name of vendored) {
			expect(NOTICES, name).toContain(`${name}.tsx`);
		}
		// Table rows read `Name.tsx`, `Name.css`; other files named in the text are call sites.
		const listed = [...NOTICES.matchAll(/`(\w+)\.tsx`, `\1\.css`/gu)].map((m) => m[1]);
		expect(listed.toSorted()).toStrictEqual(vendored.toSorted());
		for (const name of listed) {
			expect(vendored, name).toContain(name);
		}
	});

	it("keeps the vendored licence next to the vendored code", () => {
		expect(existsSync(fromRoot(`${VENDOR_DIR}/LICENSE.md`))).toBe(true);
		expect(NOTICES).toContain(`${VENDOR_DIR}/LICENSE.md`);
	});

	it("explains every reviewed licence exception in the notices", () => {
		const policy = JSON.parse(read("scripts/license-policy.json")) as {
			reviewed: { package: string }[];
		};
		for (const { package: name } of policy.reviewed) {
			expect(NOTICES, name).toContain(name);
		}
	});
});
