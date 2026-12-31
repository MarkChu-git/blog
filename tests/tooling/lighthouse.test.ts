import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { readJson } from "./helpers/pkg";
import { run } from "./helpers/spawn";
import { workflow } from "./helpers/workflows";

type Assertion = [
	level: "off" | "warn" | "error",
	options: { minScore?: number; maxNumericValue?: number; aggregationMethod?: string },
];

interface Lighthouserc {
	ci: {
		collect: {
			startServerCommand: string;
			startServerReadyPattern: string;
			url: string[];
			numberOfRuns: number;
			settings: { preset: string; chromeFlags: string };
		};
		assert: { preset?: string; assertMatrix?: unknown; assertions: Record<string, Assertion> };
		upload: { target: string; outputDir: string };
	};
}

const RC = readJson("config/lighthouserc.json") as Lighthouserc;
const { collect, assert: assertConfig, upload } = RC.ci;
const ASSERTIONS = assertConfig.assertions;
const EDGE_SCRIPT = readFileSync(fromRoot("scripts/lighthouse-edge.ts"), "utf8");

/**
 * The committed floor: scores and budgets may be raised, never lowered, without editing this table
 * in the same change. Every page type is held to a perfect score: the audit runs through the edge
 * proxy that compresses like Cloudflare does, so the lab numbers describe what visitors get.
 */
const FLOORS: Record<string, { level: "error" | "warn"; min?: number; max?: number }> = {
	"categories:performance": { level: "error", min: 1 },
	"categories:accessibility": { level: "error", min: 1 },
	"categories:best-practices": { level: "error", min: 1 },
	"categories:seo": { level: "error", min: 1 },
	"cumulative-layout-shift": { level: "error", max: 0.1 },
	"total-blocking-time": { level: "warn", max: 300 },
};

function urlPath(url: string): string {
	return new URL(url).pathname;
}

describe("config/lighthouserc.json: collection", () => {
	it("audits the home page, an article and the list of series", () => {
		expect(collect.url.map(urlPath)).toStrictEqual([
			"/",
			"/posts/inkstone-from-scratch-part-3",
			"/series",
		]);
	});

	it("audits through the edge proxy, which sits in front of the CI preview server", () => {
		const proxyPort = /LH_PORT \?\? (\d+)/u.exec(EDGE_SCRIPT)?.[1];
		const upstream = /LH_UPSTREAM \?\? "http:\/\/localhost:(\d+)"/u.exec(EDGE_SCRIPT)?.[1];
		expect(proxyPort).toBeDefined();
		for (const url of collect.url) {
			expect(new URL(url).origin, url).toBe(`http://localhost:${proxyPort}`);
		}
		const lighthouse = workflow("ci.yml").jobs.lighthouse;
		const starts = (lighthouse.steps ?? []).map((s) => s.run ?? "").join("\n");
		expect(starts).toContain("./scripts/preview-demo.sh");
		const script = readFileSync(fromRoot("scripts/preview-demo.sh"), "utf8");
		expect(script).toContain("astro preview --background");
		expect(script).toContain(`http://localhost:${upstream}/`);
	});

	it("starts the edge proxy itself and waits for the line it prints", () => {
		expect(collect.startServerCommand).toBe("bun scripts/lighthouse-edge.ts");
		expect(existsSync(fromRoot("scripts/lighthouse-edge.ts"))).toBe(true);
		expect(EDGE_SCRIPT).toContain(collect.startServerReadyPattern);
	});

	it("audits real pages: the article slug is one of the demo texts", () => {
		const slug = urlPath(collect.url[1]).replace("/posts/", "");
		expect(existsSync(fromRoot(`demo/posts/${slug}.en.md`))).toBe(true);
	});

	it("audits real pages: every URL has a route in src/pages", () => {
		expect(existsSync(fromRoot("src/pages/index.astro"))).toBe(true);
		expect(existsSync(fromRoot("src/pages/posts/[slug].astro"))).toBe(true);
		expect(existsSync(fromRoot("src/pages/series/index.astro"))).toBe(true);
	});

	it("takes at least two runs so one noisy run cannot decide", () => {
		expect(collect.numberOfRuns).toBeGreaterThanOrEqual(2);
	});

	it("emulates a desktop, as the reading layout requires", () => {
		expect(collect.settings.preset).toBe("desktop");
	});

	it("runs headless without a sandbox, which CI containers require", () => {
		expect(collect.settings.chromeFlags).toContain("--no-sandbox");
		expect(collect.settings.chromeFlags).toContain("--headless");
	});

	it("has no duplicate URLs", () => {
		expect(new Set(collect.url).size).toBe(collect.url.length);
	});
});

describe("config/lighthouserc.json: assertions", () => {
	it("lists explicit assertions only, with no preset and no per-URL matrix", () => {
		expect(assertConfig.preset).toBeUndefined();
		expect(assertConfig.assertMatrix).toBeUndefined();
		expect(Object.keys(ASSERTIONS).length).toBeGreaterThan(0);
	});

	it.each(Object.keys(FLOORS))("keeps the committed assertion %s", (key) => {
		expect(ASSERTIONS[key], key).toBeDefined();
	});

	it.each(Object.entries(FLOORS))("%s is not weaker than the committed floor", (key, floor) => {
		const [level, options] = ASSERTIONS[key] ?? ["off", {}];
		const strictness = { off: 0, warn: 1, error: 2 };
		expect(strictness[level]).toBeGreaterThanOrEqual(strictness[floor.level]);
		expect(options.minScore ?? 1).toBeGreaterThanOrEqual(floor.min ?? 0);
		expect(options.maxNumericValue ?? 0).toBeLessThanOrEqual(floor.max ?? Number.POSITIVE_INFINITY);
	});

	it("never turns an audit off", () => {
		for (const [key, [level]] of Object.entries(ASSERTIONS)) {
			expect(level, key).not.toBe("off");
		}
	});

	it("uses valid score and numeric bounds", () => {
		const all = Object.entries(ASSERTIONS);
		const scores = all.filter(([key]) => key.startsWith("categories:"));
		const numeric = all.filter(([key]) => !key.startsWith("categories:"));
		expect(scores.length).toBeGreaterThan(0);
		expect(numeric.length).toBeGreaterThan(0);
		for (const [key, [, options]] of scores) {
			expect(options.minScore, key).toBeGreaterThan(0);
			expect(options.minScore, key).toBeLessThanOrEqual(1);
		}
		for (const [key, [, options]] of numeric) {
			expect(options.maxNumericValue, key).toBeGreaterThan(0);
		}
	});

	it("judges each category by the median run, so one noisy run cannot fail or pass the build", () => {
		for (const [key, [, options]] of Object.entries(ASSERTIONS)) {
			if (key.startsWith("categories:")) {
				expect(options.aggregationMethod, key).toBe("median-run");
			}
		}
	});

	it("makes accessibility a hard failure, at 95 or better", () => {
		const [level, options] = ASSERTIONS["categories:accessibility"];
		expect(level).toBe("error");
		expect(options.minScore).toBeGreaterThanOrEqual(0.95);
	});

	it("asserts all four Lighthouse categories", () => {
		for (const category of ["performance", "accessibility", "best-practices", "seo"]) {
			expect(ASSERTIONS[`categories:${category}`], category).toBeDefined();
		}
	});

	it("keeps layout shift tight because the reading layout must not jump", () => {
		expect(ASSERTIONS["cumulative-layout-shift"][1].maxNumericValue).toBeLessThanOrEqual(0.1);
	});
});

describe("config/lighthouserc.json: output and CI", () => {
	it("writes reports to the filesystem, not to a public storage service", () => {
		expect(upload.target).toBe("filesystem");
		expect(upload.outputDir).toBe(".lighthouseci");
	});

	it("keeps the output directory out of git", () => {
		const result = run("git", ["check-ignore", `${upload.outputDir}/report.json`], {
			cwd: fromRoot(),
		});
		expect(result.status).toBe(0);
	});

	it("is run by CI with a pinned @lhci/cli version", () => {
		const lighthouse = workflow("ci.yml").jobs.lighthouse;
		const command = (lighthouse.steps ?? [])
			.map((s) => s.run ?? "")
			.find((r) => r.includes("lhci"));
		expect(command).toMatch(
			/^bunx @lhci\/cli@\d+\.\d+\.\d+ autorun --config=config\/lighthouserc\.json --collect\.url="\$PAGE_URL"$/u,
		);
	});

	it("gives every page of the config a runner of its own, and no other page", () => {
		const pages = workflow("ci.yml").jobs.lighthouse.strategy?.matrix?.page as { url: string }[];
		expect(pages.map(({ url }) => url)).toStrictEqual(collect.url);
	});

	it("uploads the reports from the directory the config writes to", () => {
		const lighthouse = workflow("ci.yml").jobs.lighthouse;
		const upload_ = (lighthouse.steps ?? []).find((s) =>
			s.uses?.startsWith("actions/upload-artifact@"),
		);
		expect(upload_?.with?.path).toBe(`${upload.outputDir}/`);
	});

	it("is a required check: ci-ok waits for the lighthouse job", () => {
		const needs = workflow("ci.yml").jobs["ci-ok"].needs;
		expect(needs).toContain("lighthouse");
	});

	it("is valid JSON formatted with tabs", () => {
		const text = readFileSync(fromRoot("config/lighthouserc.json"), "utf8");
		expect(text).toMatch(/^\{\n\t"ci"/u);
		expect(text).not.toMatch(/^ +"/mu);
	});
});
