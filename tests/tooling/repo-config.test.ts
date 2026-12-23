import { accessSync, constants, existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { ALL_DEPENDENCIES, PKG, readJson } from "./helpers/pkg";
import { run } from "./helpers/spawn";
import { loadWorkflows } from "./helpers/workflows";

interface TsConfig {
	extends: string;
	compilerOptions: Record<string, unknown>;
	include: string[];
}

const TSCONFIG = readJson("tsconfig.json") as TsConfig;
const TRACKED = run("git", ["ls-files"], { cwd: fromRoot() }).stdout.split("\n").filter(Boolean);
const SCRIPT_NAMES = Object.keys(PKG.scripts);

/** Commands that are not installed under node_modules/.bin. */
const BUILTIN_COMMANDS = new Set(["bun", "bunx", "node", "sh", "bash"]);

/** The program a script runs, after any leading `NAME=value` environment assignments. */
function firstCommand(script: string): string {
	const words = script.trim().split(/\s+/u);
	return words.find((word) => !/^[A-Z_][A-Z0-9_]*=/u.test(word)) ?? "";
}

/** Repository paths mentioned in a script body (`scripts/x.ts`, `.agents/hooks/y.ts`, ...). */
function pathsIn(script: string): string[] {
	return (script.match(/(?:\.\/)?(?:[\w.-]+\/)+[\w.-]+\.(?:ts|sh|json|mjs|css)\b/gu) ?? []).map(
		(p) => p.replace(/^\.\//u, ""),
	);
}

/** Names passed to `bun run` in a command line. */
function bunRunTargets(text: string): string[] {
	return [...text.matchAll(/\bbun run ([\w:-]+)/gu)].map((m) => m[1]);
}

describe("package.json: identity", () => {
	it("is a private ES-module project (nothing here is published)", () => {
		expect(PKG.private).toBe(true);
		expect(PKG.type).toBe("module");
	});

	it("pins the package manager exactly", () => {
		expect(PKG.packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/u);
	});

	it("is formatted with tabs and ends with a newline", () => {
		const text = readFileSync(fromRoot("package.json"), "utf8");
		expect(text).toMatch(/^\{\n\t"name"/u);
		expect(text.endsWith("\n")).toBe(true);
		expect(text).not.toMatch(/^ +"/mu);
	});

	it("is valid strict JSON (no trailing commas)", () => {
		expect(() => {
			JSON.parse(readFileSync(fromRoot("package.json"), "utf8"));
		}).not.toThrow();
	});

	it("has dependencies sorted alphabetically (reviewable diffs)", () => {
		for (const group of [PKG.dependencies, PKG.devDependencies]) {
			const names = Object.keys(group);
			expect(names).toStrictEqual(names.toSorted());
		}
	});
});

describe("package.json: scripts", () => {
	it("installs the Vite+ git hooks on prepare", () => {
		expect(PKG.scripts.prepare).toBe("vp config");
	});

	it("exposes every gate the AGENTS contract names", () => {
		for (const name of [
			"dev",
			"build",
			"preview",
			"typecheck",
			"lint",
			"test",
			"test:e2e",
			"knip",
			"semgrep",
			"check:no-js",
			"check:no-coauthor",
			"check:bundle",
			"test:load",
			"test:mutation",
			"audit:gate",
			"check:licenses",
			"check:renovate",
			"ci",
		]) {
			expect(SCRIPT_NAMES, name).toContain(name);
		}
	});

	it.each(Object.entries(PKG.scripts))("%s: every file it references exists", (_name, script) => {
		const missing = pathsIn(script).filter((file) => !existsSync(fromRoot(file)));
		expect(missing).toStrictEqual([]);
	});

	it.each(Object.entries(PKG.scripts))(
		"%s: its command is installed or a runtime",
		(_name, script) => {
			const command = firstCommand(script);
			const found =
				BUILTIN_COMMANDS.has(command) ||
				command.startsWith("./") ||
				existsSync(fromRoot("node_modules/.bin", command));
			expect(found, command).toBe(true);
		},
	);

	it.each(Object.entries(PKG.scripts))("%s: `bun run` targets exist", (_name, script) => {
		for (const target of bunRunTargets(script)) {
			expect(SCRIPT_NAMES, target).toContain(target);
		}
	});

	it("the shell scripts that scripts call are executable", () => {
		for (const script of Object.values(PKG.scripts).filter((s) => s.startsWith("./"))) {
			const file = fromRoot(firstCommand(script));
			expect(() => {
				accessSync(file, constants.X_OK);
			}, file).not.toThrow();
		}
	});

	it("no script installs or fetches code at run time except pinned tools", () => {
		for (const [name, script] of Object.entries(PKG.scripts)) {
			expect(script, name).not.toMatch(/curl|wget|\|\s*(?:sh|bash)\b/u);
		}
	});

	it("`ci` runs the same gates the CI workflow does, in a cheap-first order", () => {
		const steps = PKG.scripts.ci.split("&&").map((s) => s.trim());
		expect(steps).toStrictEqual([
			"bun run check:no-js",
			"bun run check:no-coauthor",
			"vp check",
			"bun run knip",
			"bun run typecheck",
			"bun run test",
			"bun run build",
		]);
	});

	it("`lint` is the same thing as `vp check`, so CI's `bun run lint` equals the local gate", () => {
		expect(PKG.scripts.lint).toBe("vp check");
	});

	it("`test` runs the Vite+ test runner once, without watch mode", () => {
		expect(PKG.scripts.test).toBe("vp test run");
	});

	it("script names use `area:action` or a single word, lowercase", () => {
		for (const name of SCRIPT_NAMES) {
			expect(name, name).toMatch(/^[a-z][a-z0-9-]*(?::[a-z0-9-]+)*$/u);
		}
	});
});

describe("workflows and package.json agree", () => {
	const workflows = loadWorkflows();
	const runs = workflows.flatMap((wf) =>
		Object.values(wf.jobs).flatMap((job) => (job.steps ?? []).map((s) => s.run ?? "")),
	);

	it("every `bun run <name>` in a workflow is a real script", () => {
		const targets = new Set(runs.flatMap((r) => bunRunTargets(r)));
		expect(targets.size).toBeGreaterThanOrEqual(6);
		for (const target of targets) {
			expect(SCRIPT_NAMES, target).toContain(target);
		}
	});

	it("every repository file a workflow step runs exists", () => {
		const files = runs
			.flatMap((text) => pathsIn(text))
			.filter((file) => !file.startsWith("node_modules") && !file.startsWith("http"));
		expect(files.length).toBeGreaterThan(0);
		expect(files.filter((file) => !existsSync(fromRoot(file)))).toStrictEqual([]);
	});

	it("cI runs every gate that `bun run ci` runs", () => {
		const ci = runs.join("\n");
		for (const target of [
			"check:no-js",
			"check:no-coauthor",
			"lint",
			"knip",
			"typecheck",
			"test",
			"build",
		]) {
			expect(ci, target).toContain(`bun run ${target}`);
		}
	});

	it("cI installs with a frozen lockfile everywhere it installs", () => {
		const installs = runs.filter((r) => r.includes("bun install"));
		expect(installs.length).toBeGreaterThan(3);
		for (const install of installs) {
			expect(install).toContain("--frozen-lockfile");
		}
	});

	it("the Bun version CI uses is the one package.json pins", () => {
		const setups = workflows.flatMap((wf) =>
			Object.values(wf.jobs).flatMap((job) =>
				(job.steps ?? []).filter((s) => s.uses?.startsWith("oven-sh/setup-bun@")),
			),
		);
		expect(setups.length).toBeGreaterThan(3);
		for (const step of setups) {
			expect(step.with?.["bun-version-file"]).toBe("package.json");
		}
	});
});

describe("package.json: dependencies", () => {
	it("never lists a package as both dependency and devDependency", () => {
		const both = Object.keys(PKG.dependencies).filter((name) => name in PKG.devDependencies);
		expect(both).toStrictEqual([]);
	});

	it.each(ALL_DEPENDENCIES)("%s (%s) uses an acceptable version specifier", (name, spec) => {
		const ok =
			/^\^?\d+\.\d+\.\d+$/u.test(spec) ||
			spec === "file:plugins/blog-blocks" ||
			spec.startsWith("npm:@voidzero-dev/vite-plus-core@");
		expect(ok, `${name}: ${spec}`).toBe(true);
		expect(spec).not.toMatch(/^[*]|latest|next|git|http/u);
	});

	it("allows `file:` only for the workspace plugin", () => {
		const files = ALL_DEPENDENCIES.filter(([, spec]) => spec.startsWith("file:")).map(
			([name]) => name,
		);
		expect(files).toStrictEqual(["@local/blog-blocks"]);
		expect(existsSync(fromRoot("plugins/blog-blocks/package.json"))).toBe(true);
	});

	it("pins React and React DOM to the same exact version (they must match)", () => {
		expect(PKG.dependencies.react).toMatch(/^\d+\.\d+\.\d+$/u);
		expect(PKG.dependencies["react-dom"]).toBe(PKG.dependencies.react);
	});

	it("pins vite-plus exactly, because it bundles the linter and formatter versions", () => {
		expect(PKG.devDependencies["vite-plus"]).toMatch(/^\d+\.\d+\.\d+$/u);
	});

	it("overrides `vite` with the same Vite+ core the devDependency names", () => {
		expect(PKG.overrides?.vite).toBe(PKG.devDependencies.vite);
	});

	it("has every dependency installed", () => {
		for (const [name] of ALL_DEPENDENCIES) {
			expect(existsSync(fromRoot("node_modules", name, "package.json")), name).toBe(true);
		}
	});

	it("installs the exact versions the exact pins ask for", () => {
		for (const name of ["react", "react-dom", "vite-plus"]) {
			const installed = readJson(`node_modules/${name}/package.json`) as { version: string };
			const wanted = PKG.dependencies[name] ?? PKG.devDependencies[name];
			expect(installed.version, name).toBe(wanted);
		}
	});

	it("keeps production code free of test and tooling packages", () => {
		const tooling = [
			"@playwright/test",
			"@axe-core/playwright",
			"@stryker-mutator/core",
			"autocannon",
			"knip",
			"yaml",
			"wrangler",
			"vite-plus",
		];
		for (const name of tooling) {
			expect(Object.keys(PKG.dependencies), name).not.toContain(name);
		}
	});

	it("only trusts install scripts of the packages that need them", () => {
		expect(PKG.trustedDependencies?.toSorted()).toStrictEqual(["esbuild", "workerd"]);
	});

	it("keeps type packages out of production dependencies", () => {
		expect(Object.keys(PKG.dependencies).filter((n) => n.startsWith("@types/"))).toStrictEqual([]);
	});

	it("has a lockfile that is tracked, text, and in step with package.json", () => {
		expect(TRACKED).toContain("bun.lock");
		const result = run("bun", ["install", "--frozen-lockfile", "--dry-run"], {
			cwd: fromRoot(),
			timeout: 120_000,
		});
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});

	it("never commits another package manager's lockfile", () => {
		for (const lock of ["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb"]) {
			expect(TRACKED, lock).not.toContain(lock);
		}
	});
});

/** Every file that TypeScript compiles for a project. */
function program(project: string): Set<string> {
	const result = run(fromRoot("node_modules/.bin/tsc"), ["--listFilesOnly", "-p", project], {
		cwd: fromRoot(),
		timeout: 120_000,
	});
	return new Set(result.stdout.split("\n").filter(Boolean));
}

describe("tsconfig.json", () => {
	const listed = program("tsconfig.json");
	/** `payload/` is a project of its own, with its own dependencies and compiler options. */
	const listedByPayload = program("payload/tsconfig.json");

	it("extends Astro's strict preset", () => {
		expect(TSCONFIG.extends).toBe("astro/tsconfigs/strict");
	});

	it("forbids JavaScript, as the repository does", () => {
		expect(TSCONFIG.compilerOptions.allowJs).toBe(false);
	});

	it("declares only the runtime types the code uses", () => {
		expect(TSCONFIG.compilerOptions.types).toStrictEqual(["node", "bun"]);
	});

	it("lists a real program (thousands of files with the framework types)", () => {
		expect(listed.size).toBeGreaterThan(500);
	});

	it("compiles every tracked TypeScript source file of payload/ in its own program", () => {
		const sources = TRACKED.filter((file) => /^payload\/.*\.tsx?$/u.test(file));
		expect(sources.length).toBeGreaterThan(0);
		expect(sources.filter((file) => !listedByPayload.has(fromRoot(file)))).toStrictEqual([]);
	});

	it("compiles every other tracked TypeScript source file", () => {
		const sources = TRACKED.filter((file) => /\.tsx?$/u.test(file) && !file.startsWith("payload/"));
		const uncovered = sources
			.filter((file) => !listed.has(fromRoot(file)))
			// A `.d.ts` that sits next to a same-named `.ts` is shadowed by it, by design.
			.filter(
				(file) =>
					!(file.endsWith(".d.ts") && listed.has(fromRoot(file.replace(/\.d\.ts$/u, ".ts")))),
			);
		expect(uncovered).toStrictEqual([]);
	});

	it.each(["src", "scripts", "tests", ".agents/hooks", "plugins/blog-blocks/src"])(
		"includes %s",
		(dir) => {
			const files = [...listed].filter((file) => file.startsWith(`${fromRoot(dir)}${path.sep}`));
			expect(files.length, dir).toBeGreaterThan(0);
		},
	);

	it("includes the root config files (vite, astro, playwright, cloudflare, vitest mutation)", () => {
		for (const file of [
			"vite.config.ts",
			"astro.config.ts",
			"playwright.config.ts",
			"cloudflare.config.ts",
			"config/vitest.mutation.config.ts",
		]) {
			expect(listed.has(fromRoot(file)), file).toBe(true);
		}
	});

	it("includes the generated Astro, EmDash and Cloudflare type files", () => {
		expect(TSCONFIG.include).toStrictEqual(
			expect.arrayContaining([
				".astro/types.d.ts",
				"emdash-env.d.ts",
				"./.cloudflare/types/index.d.ts",
			]),
		);
	});

	it("does not include build output or dependencies", () => {
		const files = [...listed].filter(
			(file) => file.startsWith(fromRoot()) && !file.includes("/node_modules/"),
		);
		for (const file of files) {
			expect(file, file).not.toMatch(/\/(?:dist|\.wrangler|\.stryker-tmp|playwright-report)\//u);
		}
	});

	it("leaves no source directory outside the include list", () => {
		const roots = new Set(
			TRACKED.filter((file) => /\.tsx?$/u.test(file)).map((file) => file.split("/")[0]),
		);
		const included = new Set(
			TSCONFIG.include.map((entry) => entry.replace(/^\.\//u, "").split("/")[0]),
		);
		for (const top of roots) {
			const covered =
				included.has(top) ||
				top.endsWith(".ts") ||
				top.startsWith(".") ||
				// Has its own tsconfig.json; its files are checked one by one above.
				top === "payload";
			expect(covered, top).toBe(true);
		}
	});
});
