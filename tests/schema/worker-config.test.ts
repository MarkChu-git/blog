import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { ROOT, read } from "./support/site";

/**
 * Static reading of cloudflare.config.ts, astro.config.ts and src/worker.ts: the contract the
 * Worker runtime tests rely on.
 */
const cloudflare = read("cloudflare.config.ts");
const astro = read("astro.config.ts");
const worker = read("src/worker.ts");
const pkg = JSON.parse(read("package.json")) as {
	scripts: Record<string, string>;
	dependencies: Record<string, string>;
	devDependencies: Record<string, string>;
};

const bindingNames = [...cloudflare.matchAll(/^\t\t\t(\w+): bindings\.(\w+)\(/gmu)].map((m) => ({
	name: m[1] ?? "",
	kind: m[2] ?? "",
}));

describe("cloudflare.config.ts", () => {
	it("names the worker", () => {
		expect(cloudflare).toMatch(/name: "[a-z0-9-]+"/u);
	});

	it("pins a real, non-future compatibility date", () => {
		const date = /compatibilityDate: "(\d{4}-\d{2}-\d{2})"/u.exec(cloudflare)?.[1] ?? "";
		expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
		expect(Number.isNaN(Date.parse(date))).toBe(false);
		expect(new Date(date).toISOString().slice(0, 10)).toBe(date);
		expect(Date.parse(date)).toBeLessThanOrEqual(Date.now());
		expect(date >= "2025-01-01").toBe(true);
	});

	it("enables Node.js compatibility, which EmDash and Kysely rely on", () => {
		expect(cloudflare).toMatch(/compatibilityFlags: \[[^\]]*"nodejs_compat"/u);
	});

	it("points its entrypoint at the real worker file", () => {
		const entry = /entrypoint: "\.\/([^"]+)"/u.exec(cloudflare)?.[1] ?? "";
		expect(entry).toBe("src/worker.ts");
		expect(existsSync(path.join(ROOT, entry))).toBe(true);
	});

	it("has one public address, as cached pages carry the address they were rendered for", () => {
		const domains = /domains: \[([^\]]*)\]/u.exec(cloudflare)?.[1] ?? "";
		expect(domains.split(",").filter((domain) => domain.trim())).toHaveLength(1);
		expect(domains.trim()).toMatch(/^"(?:[a-z0-9-]+\.)+[a-z]+"$/u);
		expect(cloudflare).not.toContain("workersDev: true");
	});

	it("runs a scheduled trigger every minute, matching the 70s publish look-ahead", () => {
		expect(cloudflare).toMatch(/triggers\.scheduled\(\{\s*schedule: "\* \* \* \* \*"/u);
	});

	it("declares exactly the bindings the site uses", () => {
		expect(bindingNames).toStrictEqual([
			{ name: "DB", kind: "d1" },
			{ name: "MEDIA", kind: "r2" },
			{ name: "LOADER", kind: "workerLoader" },
			{ name: "IMAGES", kind: "images" },
			{ name: "ASSETS", kind: "assets" },
		]);
	});

	it("does not declare a Durable Object it has no class for", () => {
		expect(cloudflare).not.toContain("durableObject");
		expect(worker).not.toContain("EmDashRoom");
	});

	it("names its D1 database and R2 bucket distinctly", () => {
		const names = [...cloudflare.matchAll(/bindings\.(?:d1|r2)\(\{\s*name: "([^"]+)"/gu)].map(
			(m) => m[1],
		);
		expect(names).toHaveLength(2);
		expect(new Set(names).size).toBe(2);
	});

	it("uses the framework's config helper", () => {
		expect(cloudflare).toMatch(/import \{[^}]*defineConfig[^}]*\} from "cf\/config"/u);
	});
});

describe("astro.config.ts agrees with cloudflare.config.ts", () => {
	it("renders on demand, as the CMS requires", () => {
		expect(astro).toMatch(/output: "server"/u);
	});

	it("uses the Cloudflare adapter", () => {
		expect(astro).toContain("@astrojs/cloudflare");
		expect(astro).toMatch(/adapter: cloudflare\(\)/u);
	});

	it("opens the D1 binding the Worker config declares", () => {
		expect(astro).toMatch(/d1\(\{ binding: "DB"/u);
		expect(bindingNames.find((b) => b.name === "DB")?.kind).toBe("d1");
	});

	it("opens the R2 binding the Worker config declares", () => {
		expect(astro).toMatch(/r2\(\{ binding: "MEDIA" \}\)/u);
		expect(bindingNames.find((b) => b.name === "MEDIA")?.kind).toBe("r2");
	});

	it("only enables sandboxed plugins when the Worker Loader binding exists", () => {
		if (/sandboxRunner: sandbox\(\)/u.test(astro)) {
			expect(bindingNames.map((b) => b.name)).toContain("LOADER");
		}
	});

	it("registers the local blog-blocks plugin", () => {
		expect(astro).toContain("blogBlocksPlugin()");
		expect(pkg.dependencies["@local/blog-blocks"]).toBe("file:plugins/blog-blocks");
	});

	it("configures the site's fonts through Astro's font pipeline", () => {
		expect(astro).toContain('cssVariable: "--font-body"');
		expect(astro).toContain('cssVariable: "--font-mono"');
	});
});

describe("src/worker.ts", () => {
	it("is EmDash's Worker, whose cron can clear the page cache", () => {
		expect(worker).toContain('from "@emdash-cms/cloudflare/worker"');
		expect(worker).toMatch(/export default class \w+ extends EmDashWorker/u);
	});

	it("re-exports PluginBridge so the sandbox can bind to it", () => {
		expect(worker).toMatch(/export \{ PluginBridge \} from "@emdash-cms\/cloudflare\/worker"/u);
	});

	it("stays tiny: no routing or business logic belongs here", () => {
		expect(worker.split("\n").length).toBeLessThan(40);
	});
});

describe("scripts and dependencies the Worker needs", () => {
	it("has deploy that builds before deploying from the prebuilt output", () => {
		expect(pkg.scripts.deploy).toBe("astro build && cf deploy --prebuilt");
	});

	it("depends on the EmDash Cloudflare integration", () => {
		expect(pkg.dependencies["@emdash-cms/cloudflare"]).toBeDefined();
		expect(pkg.dependencies.emdash).toBeDefined();
	});

	it("keeps CI's gate list complete", () => {
		const ci = pkg.scripts.ci ?? "";
		for (const step of [
			"check:no-js",
			"check:no-coauthor",
			"vp check",
			"knip",
			"typecheck",
			"test",
			"build",
		]) {
			expect(ci, step).toContain(step);
		}
	});

	it("exposes test, coverage and benchmark scripts", () => {
		expect(pkg.scripts.test).toBe("vp test run");
		expect(pkg.scripts["test:coverage"]).toContain("--coverage");
		expect(pkg.scripts.bench).toContain("bench");
	});
});
