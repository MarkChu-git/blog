import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { spacesFor } from "../../scripts/spaces";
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

	it("enables Node.js compatibility", () => {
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

	it("declares exactly the bindings the site uses: nothing is stored here", () => {
		expect(bindingNames).toStrictEqual([
			{ name: "INKSTONE_KEY", kind: "secret" },
			{ name: "INKSTONE_NOTES_KEY", kind: "secret" },
			{ name: "INKSTONE_DOCS_KEY", kind: "secret" },
			{ name: "IMAGES", kind: "images" },
			{ name: "ASSETS", kind: "assets" },
		]);
		expect(cloudflare).not.toMatch(/durableObject|triggers|d1\(|r2\(/u);
	});

	it("has a secret for each space that is set up in Inkstone, and the other way round", () => {
		const secrets = bindingNames.filter(({ kind }) => kind === "secret").map(({ name }) => name);
		expect(spacesFor("https://site.test").map(({ secret }) => secret)).toStrictEqual(secrets);
	});

	it("uses the framework's config helper", () => {
		expect(cloudflare).toMatch(/import \{[^}]*defineConfig[^}]*\} from "cf\/config"/u);
	});
});

describe("astro.config.ts agrees with cloudflare.config.ts", () => {
	it("renders on demand, as texts are published at any time", () => {
		expect(astro).toMatch(/output: "server"/u);
	});

	it("uses the Cloudflare adapter", () => {
		expect(astro).toContain("@astrojs/cloudflare");
		expect(astro).toMatch(/adapter: cloudflare\(\)/u);
	});

	it("may take pictures from the Inkstone it is built for, and from nowhere else", () => {
		expect(astro).toContain("siteConfig.inkstone");
		expect(astro).toMatch(/remotePatterns|domains/u);
	});

	it("configures the site's fonts through Astro's font pipeline", () => {
		expect(astro).toContain('cssVariable: "--font-body"');
		expect(astro).toContain('cssVariable: "--font-mono"');
	});
});

describe("src/worker.ts", () => {
	it("is Astro's own, with a guard and headers around it", () => {
		expect(worker).toContain('from "@astrojs/cloudflare/entrypoints/server"');
		expect(worker).toMatch(/satisfies ExportedHandler<Env>/u);
	});

	it("stays tiny: no routing or business logic belongs here", () => {
		expect(worker.split("\n").length).toBeLessThan(40);
	});
});

describe("scripts and dependencies the Worker needs", () => {
	it("has deploy that builds before deploying from the prebuilt output", () => {
		expect(pkg.scripts.deploy).toBe("astro build && cf deploy --prebuilt");
	});

	it("depends on Inkstone's client only: the server of the demo stays on this computer", () => {
		expect(pkg.dependencies["@tuuhub/inkstone"]).toBeDefined();
		expect(pkg.dependencies["@tuuhub/inkstone-core"]).toBeUndefined();
		expect(pkg.devDependencies["@tuuhub/inkstone-core"]).toBe(pkg.dependencies["@tuuhub/inkstone"]);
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
