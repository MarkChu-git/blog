import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vite-plus/test";

import { matchesGlob } from "./helpers/glob";
import { fromRoot } from "./helpers/paths";
import { ALL_DEPENDENCY_NAMES, PKG, readJson } from "./helpers/pkg";
import { run } from "./helpers/spawn";

interface KnipConfig {
	$schema?: string;
	entry: string[];
	project: string[];
	ignore: string[];
	ignoreDependencies: string[];
	rules: Record<string, string>;
}

const CONFIG = readJson("config/knip.json") as KnipConfig;
const TRACKED = run("git", ["ls-files"], { cwd: fromRoot() }).stdout.split("\n").filter(Boolean);
const KNIP = fromRoot("node_modules/.bin/knip");

function files(pattern: string): string[] {
	return TRACKED.filter((file) => matchesGlob(file, pattern));
}

describe("config/knip.json: configuration", () => {
	it("is a knip config with a schema", () => {
		expect(CONFIG.$schema).toContain("knip");
	});

	it.each(CONFIG.entry.map((pattern) => [pattern] as const))(
		"entry pattern %s matches a tracked file",
		(pattern) => {
			expect(files(pattern).length).toBeGreaterThan(0);
		},
	);

	it.each(CONFIG.project.map((pattern) => [pattern] as const))(
		"project pattern %s matches a tracked file",
		(pattern) => {
			expect(files(pattern).length).toBeGreaterThan(0);
		},
	);

	it("only declares entry points that are also inside the project", () => {
		const project = new Set(CONFIG.project.flatMap((pattern) => files(pattern)));
		const outside = CONFIG.entry
			.flatMap((pattern) => files(pattern))
			.filter((file) => !project.has(file));
		expect(outside).toStrictEqual([]);
	});

	it("treats every page, layout and script as an entry (Astro finds them by path)", () => {
		for (const dir of ["src/pages", "src/layouts", "src/scripts"]) {
			expect(
				CONFIG.entry.some((pattern) => pattern.startsWith(dir)),
				dir,
			).toBe(true);
		}
	});

	it("treats the runnable scripts as entries so they are not reported unused", () => {
		const scripts = TRACKED.filter((f) => /^scripts\/[^/]+\.ts$/u.test(f));
		expect(scripts.length).toBeGreaterThanOrEqual(4);
		for (const script of scripts) {
			expect(
				CONFIG.entry.some((pattern) => matchesGlob(script, pattern)),
				script,
			).toBe(true);
		}
	});

	it("covers the agent hook scripts and the tests", () => {
		expect(CONFIG.entry).toStrictEqual(
			expect.arrayContaining([".agents/hooks/*.ts", "tests/**/*.ts"]),
		);
	});

	it("does not list a package in ignoreDependencies that is not installed (a stale ignore hides nothing)", () => {
		for (const name of CONFIG.ignoreDependencies) {
			expect(ALL_DEPENDENCY_NAMES, name).toContain(name);
		}
	});

	it("ignores vendored code and nothing else broad", () => {
		expect(CONFIG.ignore).toStrictEqual(["src/ui/vendor/**"]);
		expect(files(CONFIG.ignore[0]).length).toBeGreaterThan(0);
	});

	it("fails the build on unused files and dependencies (rules are not weakened)", () => {
		for (const hidden of [
			"files",
			"dependencies",
			"devDependencies",
			"unlisted",
			"unresolved",
			"binaries",
		]) {
			expect(CONFIG.rules[hidden], hidden).toBeUndefined();
		}
	});

	it("reports unused exports as warnings, not errors (documented trade-off)", () => {
		expect(CONFIG.rules.exports).toBe("warn");
	});

	it("is wired into the local gate and CI", () => {
		expect(PKG.scripts.knip).toBe("knip --config config/knip.json");
		expect(PKG.scripts.ci).toContain("bun run knip");
	});
});

describe("knip on this repository", () => {
	it("finds no unused files, dependencies or unresolved imports", () => {
		const result = run(KNIP, ["--config", "config/knip.json"], {
			cwd: fromRoot(),
			timeout: 120_000,
		});
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});

	it("reports in JSON for tooling", () => {
		const result = run(KNIP, ["--config", "config/knip.json", "--reporter", "json"], {
			cwd: fromRoot(),
			timeout: 120_000,
		});
		expect(result.status).toBe(0);
		const report = JSON.parse(result.stdout) as { issues: unknown[] };
		expect(Array.isArray(report.issues)).toBe(true);
	});

	it("has no configuration hints (stale or redundant patterns)", () => {
		const result = run(KNIP, ["--config", "config/knip.json"], {
			cwd: fromRoot(),
			timeout: 120_000,
		});
		expect(result.stdout).not.toContain("Configuration hints");
		expect(result.stderr).not.toContain("Configuration hints");
	});
});

const dirs: string[] = [];

afterAll(() => {
	for (const dir of dirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

interface Issue {
	file: string;
	files?: { name: string }[];
	dependencies?: { name: string }[];
	devDependencies?: { name: string }[];
	exports?: { name: string }[];
	unresolved?: { name: string }[];
	unlisted?: { name: string }[];
}

/** A tiny project with exactly one problem of each kind. */
function sandbox(): string {
	const dir = mkdtempSync(path.join(tmpdir(), "knip-probe-"));
	dirs.push(dir);
	mkdirSync(path.join(dir, "src"));
	const write = (name: string, content: string): void => {
		writeFileSync(path.join(dir, name), content);
	};
	write(
		"package.json",
		JSON.stringify({
			name: "probe",
			version: "1.0.0",
			type: "module",
			private: true,
			dependencies: { "left-pad": "^1.3.0" },
			devDependencies: { "unused-dev": "^1.0.0" },
		}),
	);
	write(
		"knip.json",
		JSON.stringify({
			entry: ["src/index.ts"],
			project: ["src/**/*.ts"],
			rules: { exports: "warn" },
		}),
	);
	write(
		"src/index.ts",
		'import { helper } from "./helper";\nimport "./missing";\nimport "not-listed";\nexport const main = helper();\n',
	);
	write("src/helper.ts", "export const helper = () => 1;\nexport const deadExport = 2;\n");
	write("src/orphan.ts", "export const orphan = 3;\n");
	return dir;
}

describe("knip really detects problems (proof the gate is not a rubber stamp)", () => {
	const dir = sandbox();
	const result = run(KNIP, ["--reporter", "json"], { cwd: dir, timeout: 120_000 });
	const issues = (JSON.parse(result.stdout) as { issues: Issue[] }).issues;
	const all = (key: keyof Issue): string[] =>
		issues.flatMap((issue) =>
			((issue[key] as { name: string }[] | undefined) ?? []).map((i) => i.name),
		);

	it("exits non-zero", () => {
		expect(result.status).toBe(1);
	});

	it("finds the file nothing imports", () => {
		expect(issues.flatMap((i) => i.files ?? []).length).toBeGreaterThan(0);
		expect(issues.some((i) => i.file === "src/orphan.ts")).toBe(true);
	});

	it("finds the dependency nothing uses", () => {
		expect(all("dependencies")).toContain("left-pad");
	});

	it("finds the dev dependency nothing uses", () => {
		expect(all("devDependencies")).toContain("unused-dev");
	});

	it("finds the export nothing imports", () => {
		expect(all("exports")).toContain("deadExport");
	});

	it("finds the import that resolves to no file", () => {
		expect(all("unresolved")).toContain("./missing");
	});

	it("finds the package that is imported but not listed", () => {
		expect(all("unlisted")).toContain("not-listed");
	});

	it("passes once the problems are fixed", () => {
		const clean = mkdtempSync(path.join(tmpdir(), "knip-clean-"));
		dirs.push(clean);
		mkdirSync(path.join(clean, "src"));
		writeFileSync(
			path.join(clean, "package.json"),
			JSON.stringify({ name: "clean", version: "1.0.0", type: "module", private: true }),
		);
		writeFileSync(
			path.join(clean, "knip.json"),
			JSON.stringify({ entry: ["src/index.ts"], project: ["src/**/*.ts"] }),
		);
		writeFileSync(
			path.join(clean, "src/index.ts"),
			'import { helper } from "./helper";\nexport const main = helper();\n',
		);
		writeFileSync(path.join(clean, "src/helper.ts"), "export const helper = () => 1;\n");
		const second = run(KNIP, [], { cwd: clean, timeout: 120_000 });
		expect(second.status, second.stdout).toBe(0);
	});
});
