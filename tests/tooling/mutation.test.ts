import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { PKG, readJson } from "./helpers/pkg";
import { run } from "./helpers/spawn";

interface StrykerConfig {
	testRunner: string;
	plugins: string[];
	vitest: { configFile: string; pool: string };
	mutate: string[];
	coverageAnalysis: string;
	reporters: string[];
	thresholds: { high: number; low: number; break: number };
	ignorePatterns: string[];
	tempDirName: string;
	cleanTempDir: boolean;
	concurrency: number;
}

const CONFIG = readJson("config/stryker.config.json") as StrykerConfig;
const TRACKED = run("git", ["ls-files"], { cwd: fromRoot() }).stdout.split("\n");

/** Minimal glob support for the patterns used in `mutate` (`dir/*.ts` and exact files). */
function expand(pattern: string): string[] {
	if (!pattern.includes("*")) {
		return TRACKED.filter((file) => file === pattern);
	}
	const dir = path.posix.dirname(pattern);
	const extension = path.posix.extname(pattern);
	return TRACKED.filter(
		(file) =>
			path.posix.dirname(file) === dir && file.endsWith(extension) && !file.endsWith(".test.ts"),
	);
}

const LEFT_OUT = CONFIG.mutate
	.filter((pattern) => pattern.startsWith("!"))
	.map((pattern) => pattern.slice(1));
const PATTERNS = CONFIG.mutate.filter((pattern) => !pattern.startsWith("!"));
const MUTATED = PATTERNS.flatMap((pattern) => expand(pattern)).filter(
	(file) => !LEFT_OUT.includes(file),
);

describe("config/stryker.config.json", () => {
	it("uses the vitest runner through the installed plugin", () => {
		expect(CONFIG.testRunner).toBe("vitest");
		expect(CONFIG.plugins).toContain("@stryker-mutator/vitest-runner");
		expect(PKG.devDependencies["@stryker-mutator/core"]).toBeDefined();
		expect(PKG.devDependencies["@stryker-mutator/vitest-runner"]).toBeDefined();
	});

	it("keeps core and runner on the same version (Stryker requires an exact match)", () => {
		const core = PKG.devDependencies["@stryker-mutator/core"].replace(/^[\^~]/u, "");
		const runner = PKG.devDependencies["@stryker-mutator/vitest-runner"].replace(/^[\^~]/u, "");
		expect(runner).toBe(core);
		const installed = (
			readJson("node_modules/@stryker-mutator/core/package.json") as { version: string }
		).version;
		const installedRunner = (
			readJson("node_modules/@stryker-mutator/vitest-runner/package.json") as { version: string }
		).version;
		expect(installedRunner).toBe(installed);
	});

	it("runs Vitest in forked processes so tests that switch TZ or env work", () => {
		expect(CONFIG.vitest.pool).toBe("forks");
	});

	it("uses a dedicated Vitest config that exists", () => {
		expect(existsSync(fromRoot(CONFIG.vitest.configFile))).toBe(true);
	});

	it("mutates what decides something without a browser", () => {
		expect(MUTATED.toSorted()).toStrictEqual(
			[
				"src/ui/format.ts",
				"src/ui/motion.ts",
				"src/features/theme-switch/theme-mode.ts",
				"src/features/posts/rows.ts",
				"src/features/series/cards.ts",
				"src/utils/cover-image.ts",
				"src/features/docs/groups.ts",
				"src/utils/highlighter.ts",
				"src/features/palette/internal-path.ts",
				"src/utils/languages.ts",
				"src/utils/page-intro.ts",
				"src/features/search/search-query.ts",
				"src/features/search/search.ts",
				"src/utils/security-headers.ts",
				"src/features/search/snippet.ts",
				"src/features/notes/thought.ts",
				"src/features/masthead/way.ts",
				"src/features/article/reading.ts",
				"src/features/share/title.ts",
				"src/features/wall/hold.ts",
				"src/features/wall/keys.ts",
				"src/inkstone/addresses.ts",
				"src/inkstone/entries.ts",
				"src/inkstone/html.ts",
				"src/inkstone/intros.ts",
				"src/inkstone/markdown.ts",
				"src/inkstone/nodes.ts",
				"src/inkstone/source.ts",
				"src/inkstone/terms.ts",
				"src/link/instagram.ts",
				"src/link/look.ts",
				"src/link/netease.ts",
				"src/link/picture.ts",
				"src/link/post.ts",
				"src/link/read.ts",
				"src/link/signed.ts",
				"src/link/sites.ts",
				"src/link/song.ts",
				"src/link/telegram.ts",
			].toSorted(),
		);
	});

	it("every mutate pattern matches at least one tracked file", () => {
		for (const pattern of [...PATTERNS, ...LEFT_OUT]) {
			expect(expand(pattern).length, pattern).toBeGreaterThan(0);
		}
	});

	it("leaves out only what holds no decision: types and drawings", () => {
		expect(LEFT_OUT).toStrictEqual(["src/link/types.ts", "src/link/icons.ts"]);
	});

	it("never mutates tests, generated code or vendored code", () => {
		for (const file of MUTATED) {
			expect(file, file).not.toMatch(/\.test\.|\/vendor\/|\.d\.ts$|^tests\//u);
		}
	});

	it("uses per-test coverage so each mutant runs only the tests that reach it", () => {
		expect(CONFIG.coverageAnalysis).toBe("perTest");
	});

	it("has a break threshold that fails under 95, and never lies above the low mark", () => {
		expect(CONFIG.thresholds.break).toBeGreaterThanOrEqual(95);
		expect(CONFIG.thresholds.break).toBeLessThanOrEqual(CONFIG.thresholds.low);
		expect(CONFIG.thresholds.low).toBeLessThan(CONFIG.thresholds.high);
		expect(CONFIG.thresholds.high).toBeLessThanOrEqual(100);
	});

	it("limits concurrency to what a shared CI runner can take", () => {
		expect(CONFIG.concurrency).toBeLessThanOrEqual(4);
	});

	it("writes a machine-readable report next to the HTML one", () => {
		expect(CONFIG.reporters).toStrictEqual(expect.arrayContaining(["clear-text", "html", "json"]));
	});

	it("keeps its sandbox and reports out of git", () => {
		for (const file of [`${CONFIG.tempDirName}/x`, "reports/mutation/index.html"]) {
			const result = run("git", ["check-ignore", file], { cwd: fromRoot() });
			expect(result.status, file).toBe(0);
		}
	});

	it("keeps symlinked tool folders out of the sandbox (Stryker cannot copy them)", () => {
		expect(CONFIG.ignorePatterns).toContain(".claude");
	});

	it("cleans its temporary directory", () => {
		expect(CONFIG.cleanTempDir).toBe(true);
	});
});

describe("mutation testing is opt-in", () => {
	it("is exposed as `test:mutation`", () => {
		expect(PKG.scripts["test:mutation"]).toBe("stryker run config/stryker.config.json");
	});

	it("is not part of `test` or `ci` (it takes minutes)", () => {
		expect(PKG.scripts.test).not.toContain("stryker");
		expect(PKG.scripts.test).not.toContain("mutation");
		expect(PKG.scripts.ci).not.toContain("mutation");
	});

	it("the default Vitest run does not pick up the mutation config", () => {
		const viteConfig = run("grep", ["-c", "vitest.mutation", "vite.config.ts"], {
			cwd: fromRoot(),
		});
		expect(viteConfig.stdout.trim()).toBe("0");
	});

	it("the mutation Vitest config runs every unit and property test, not a list of names that grows old", () => {
		const text = run("cat", ["config/vitest.mutation.config.ts"], { cwd: fromRoot() }).stdout;
		expect(text).toContain('include: ["tests/{unit,property}/**/*.test.ts"]');
		expect(text).not.toContain("tests/tooling");
		expect(text).not.toContain("tests/e2e");
	});
});

const OPT_IN = process.env.MUTATION === "1";
if (!OPT_IN) {
	console.warn("SKIPPED running Stryker: set MUTATION=1 to run the mutation probes (about 30 s).");
}

const probes: string[] = [];

afterAll(() => {
	for (const dir of probes.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

const MATH_SOURCE = `export function clamp(value: number, min: number, max: number): number {
	if (min > max) {
		throw new RangeError("min must not exceed max");
	}
	return Math.min(Math.max(value, min), max);
}

export function isEven(n: number): boolean {
	return n % 2 === 0;
}
`;

const STRONG_TESTS = `import { describe, expect, it } from "vite-plus/test";
import { clamp, isEven } from "../src/math";

describe("clamp", () => {
	it("passes values inside the range through", () => {
		expect(clamp(5, 0, 10)).toBe(5);
	});
	it("raises values below the range to the minimum", () => {
		expect(clamp(-5, 0, 10)).toBe(0);
	});
	it("lowers values above the range to the maximum", () => {
		expect(clamp(15, 0, 10)).toBe(10);
	});
	it("keeps the bounds themselves", () => {
		expect(clamp(0, 0, 10)).toBe(0);
		expect(clamp(10, 0, 10)).toBe(10);
	});
	it("accepts an empty range", () => {
		expect(clamp(3, 4, 4)).toBe(4);
	});
	it("rejects an inverted range", () => {
		expect(() => clamp(1, 2, 1)).toThrow("min must not exceed max");
	});
});

describe("isEven", () => {
	it("is true for even numbers", () => {
		expect(isEven(0)).toBe(true);
		expect(isEven(4)).toBe(true);
	});
	it("is false for odd numbers", () => {
		expect(isEven(3)).toBe(false);
		expect(isEven(-1)).toBe(false);
	});
});
`;

const WEAK_TESTS = `import { describe, it } from "vite-plus/test";
import { clamp, isEven } from "../src/math";

describe("math", () => {
	it("runs without crashing", () => {
		clamp(5, 0, 10);
		isEven(2);
	});
});
`;

/** A throwaway project: same Stryker + Vite+ wiring as the repo, a tiny module and given tests. */
function probe(tests: string): string {
	const dir = mkdtempSync(path.join(tmpdir(), "stryker-probe-"));
	probes.push(dir);
	mkdirSync(path.join(dir, "src"));
	mkdirSync(path.join(dir, "tests"));
	symlinkSync(fromRoot("node_modules"), path.join(dir, "node_modules"));
	writeFileSync(path.join(dir, "package.json"), '{"name":"probe","type":"module","private":true}');
	writeFileSync(path.join(dir, "src/math.ts"), MATH_SOURCE);
	writeFileSync(path.join(dir, "tests/math.test.ts"), tests);
	writeFileSync(
		path.join(dir, "vitest.config.ts"),
		'import { defineConfig } from "vite-plus";\nexport default defineConfig({ test: { include: ["tests/**/*.test.ts"] } });\n',
	);
	const config = {
		testRunner: "vitest",
		plugins: ["@stryker-mutator/vitest-runner"],
		vitest: { configFile: "vitest.config.ts", pool: "forks" },
		mutate: ["src/math.ts"],
		coverageAnalysis: "perTest",
		reporters: ["clear-text", "json"],
		jsonReporter: { fileName: "reports/mutation.json" },
		thresholds: CONFIG.thresholds,
		concurrency: 1,
		tempDirName: ".stryker-tmp",
		disableTypeChecks: "src/**/*.ts",
	};
	writeFileSync(path.join(dir, "stryker.config.json"), JSON.stringify(config));
	return dir;
}

function stryker(dir: string) {
	return run(path.join(fromRoot("node_modules/.bin"), "stryker"), ["run"], {
		cwd: dir,
		timeout: 170_000,
	});
}

describe.skipIf(!OPT_IN)("stryker with Vite+ on a probe project", () => {
	it("passes the break threshold when the tests really assert behaviour", () => {
		const result = stryker(probe(STRONG_TESTS));
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
		expect(result.stdout).toMatch(
			/Final mutation score of \d+(?:\.\d+)? is greater than or equal to break threshold/u,
		);
	}, 180_000);

	it("fails the build when tests run the code but assert nothing (survivors are not hidden)", () => {
		const result = stryker(probe(WEAK_TESTS));
		expect(result.status).not.toBe(0);
		expect(result.stdout).toContain("[Survived]");
		expect(result.stderr + result.stdout).toMatch(/under breaking threshold/u);
	}, 180_000);

	it("reports surviving mutants with the exact source line so they can be fixed", () => {
		const dir = probe(WEAK_TESTS);
		const result = stryker(dir);
		expect(result.stdout).toMatch(/src\/math\.ts:\d+:\d+/u);
		expect(result.stdout).toContain("Math.min(Math.max(value, min), max)");
	}, 180_000);

	it("refuses to run when no test reaches the mutated module", () => {
		const dir = probe(
			'import { it } from "vite-plus/test";\nit("placeholder", () => undefined);\n',
		);
		const result = stryker(dir);
		expect(result.status).not.toBe(0);
		expect(result.stdout).toContain("No tests were executed");
	}, 180_000);
});

describe.skipIf(!OPT_IN)("stryker with the committed config", () => {
	// The whole of it is `bun run test:mutation`, which the daily job runs before this.
	it("tests a real module, and it meets the break threshold", () => {
		// Its report must not take the place of the one of everything, which the job keeps.
		const only = ["--mutate", "src/ui/format.ts", "--reporters", "clear-text"];
		const args = ["run", "config/stryker.config.json", ...only];
		const result = run(path.join(fromRoot("node_modules/.bin"), "stryker"), args, {
			cwd: fromRoot(),
			timeout: 480_000,
		});
		expect(result.status, result.stdout.slice(-3000)).toBe(0);
	}, 500_000);
});
