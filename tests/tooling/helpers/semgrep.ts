import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { parse, stringify } from "yaml";

import { fromRoot } from "./paths";
import { cleanEnv, run } from "./spawn";

export const RULES_DIR = fromRoot(".semgrep");
export const FIXTURES_DIR = fromRoot("tests/tooling/fixtures/semgrep");

export interface Rule {
	id: string;
	languages: string[];
	severity: string;
	message: string;
	paths?: { include?: string[]; exclude?: string[] };
}

/** Stems of every rule file in .semgrep (site, site-astro, ...). */
export function ruleFiles(): string[] {
	return readdirSync(RULES_DIR)
		.filter((file) => file.endsWith(".yml"))
		.map((file) => file.replace(/\.yml$/u, ""))
		.toSorted();
}

/** The parsed rules of one rule file. */
export function loadRules(stem: string): Rule[] {
	const doc = parse(readFileSync(path.join(RULES_DIR, `${stem}.yml`), "utf8")) as { rules: Rule[] };
	return doc.rules;
}

/** Fixture files (`<stem>.<ext>.fixture`) belonging to a rule file. */
export function fixturesFor(stem: string): string[] {
	return readdirSync(FIXTURES_DIR)
		.filter((file) => file.startsWith(`${stem}.`) && file.endsWith(".fixture"))
		.toSorted();
}

export interface Annotation {
	kind: "ruleid" | "ok";
	rule: string;
	file: string;
	line: number;
}

const ANNOTATION = /(?:\/\/|\/\*|<!--|\{\/\*|#)\s*(ruleid|ok):\s*([\w.-]+)/u;

/** Every `ruleid:` / `ok:` annotation in the fixtures of a rule file. */
export function annotations(stem: string): Annotation[] {
	const out: Annotation[] = [];
	for (const file of fixturesFor(stem)) {
		const lines = readFileSync(path.join(FIXTURES_DIR, file), "utf8").split("\n");
		for (const [index, text] of lines.entries()) {
			const match = ANNOTATION.exec(text);
			if (match) {
				out.push({ kind: match[1] as Annotation["kind"], rule: match[2], file, line: index + 1 });
			}
		}
	}
	return out;
}

interface CheckResult {
	passed: boolean;
	errors: unknown[];
	matches: Record<string, { expected_lines: number[]; reported_lines: number[] }>;
}

export interface TestRun {
	status: number | null;
	stderr: string;
	checks: Record<string, CheckResult>;
	configMissingTests: string[];
	configWithErrors: string[];
}

/**
 * Run `semgrep --test` for one rule file in a scratch directory: the rule file (without its
 * `paths:` scoping, which `--test` cannot exercise) next to its fixtures renamed to real sources.
 */
export function semgrepTest(stem: string): TestRun {
	const dir = mkdtempSync(path.join(tmpdir(), "semgrep-test-"));
	try {
		const rules = loadRules(stem).map((rule) => {
			const { paths: _paths, ...rest } = rule;
			return rest;
		});
		writeFileSync(path.join(dir, `${stem}.yml`), stringify({ rules }));
		for (const fixture of fixturesFor(stem)) {
			cpSync(path.join(FIXTURES_DIR, fixture), path.join(dir, fixture.replace(/\.fixture$/u, "")));
		}
		const result = run(
			"semgrep",
			["--test", "--json", "--metrics=off", "--disable-version-check", "."],
			{
				cwd: dir,
				env: cleanEnv({ SEMGREP_SEND_METRICS: "off" }),
				timeout: 180_000,
			},
		);
		const json = JSON.parse(result.stdout) as {
			results: Record<string, { checks: Record<string, CheckResult> }>;
			config_missing_tests: string[];
			config_with_errors: string[];
		};
		const checks: Record<string, CheckResult> = {};
		for (const file of Object.values(json.results)) {
			for (const [id, check] of Object.entries(file.checks)) {
				checks[id] = check;
			}
		}
		return {
			status: result.status,
			stderr: result.stderr,
			checks,
			configMissingTests: json.config_missing_tests,
			configWithErrors: json.config_with_errors,
		};
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

export interface Finding {
	rule: string;
	path: string;
	line: number;
}

/** Scan a scratch tree with the real, path-scoped rule files and report where each rule fired. */
export function scanTree(files: Record<string, string>): Finding[] {
	const dir = mkdtempSync(path.join(tmpdir(), "semgrep-scan-"));
	try {
		const rulesCopy = path.join(dir, "..", `${path.basename(dir)}-rules`);
		mkdirSync(rulesCopy, { recursive: true });
		for (const stem of ruleFiles()) {
			cpSync(path.join(RULES_DIR, `${stem}.yml`), path.join(rulesCopy, `${stem}.yml`));
		}
		// An explicit .semgrepignore replaces Semgrep's defaults (which skip tests/ and vendor/).
		writeFileSync(path.join(dir, ".semgrepignore"), "node_modules/\n");
		for (const [file, content] of Object.entries(files)) {
			const full = path.join(dir, file);
			mkdirSync(path.dirname(full), { recursive: true });
			writeFileSync(full, content);
		}
		const result = run(
			"semgrep",
			[
				"scan",
				"--config",
				rulesCopy,
				"--json",
				"--metrics=off",
				"--quiet",
				"--disable-version-check",
				".",
			],
			{ cwd: dir, env: cleanEnv({ SEMGREP_SEND_METRICS: "off" }), timeout: 180_000 },
		);
		rmSync(rulesCopy, { recursive: true, force: true });
		const json = JSON.parse(result.stdout) as {
			results: { check_id: string; path: string; start: { line: number } }[];
		};
		return json.results.map((r) => ({
			rule: r.check_id.slice(r.check_id.indexOf("site.")),
			path: r.path.replace(/^\.\//u, ""),
			line: r.start.line,
		}));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

/** Does the working tree have the fixtures directory at all? */
export function fixturesPresent(): boolean {
	return existsSync(FIXTURES_DIR);
}
