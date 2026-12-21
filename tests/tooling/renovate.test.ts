import { describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { ALL_DEPENDENCY_NAMES, PKG, readJson } from "./helpers/pkg";
import { compile } from "./helpers/regex";
import { hasBinary, run } from "./helpers/spawn";
import { loadWorkflows } from "./helpers/workflows";

interface Rule {
	description?: string;
	matchPackageNames?: string[];
	matchManagers?: string[];
	matchUpdateTypes?: string[];
	groupName?: string;
	automerge?: boolean;
	minimumReleaseAge?: string;
	[key: string]: unknown;
}

interface RenovateConfig {
	$schema?: string;
	extends: string[];
	timezone?: string;
	schedule?: string[];
	prConcurrentLimit?: number;
	lockFileMaintenance?: { enabled?: boolean; schedule?: string[] };
	packageRules: Rule[];
	vulnerabilityAlerts?: { labels?: string[]; schedule?: string[] };
	[key: string]: unknown;
}

const CONFIG = readJson(".github/renovate.json") as RenovateConfig;
const RULES = CONFIG.packageRules;

/** Renovate's own matching: `*` matches all, `/re/` is a regular expression, else exact name. */
function matches(pattern: string, name: string): boolean {
	if (pattern === "*") {
		return true;
	}
	if (pattern.startsWith("/") && pattern.endsWith("/")) {
		return compile(pattern.slice(1, -1)).test(name);
	}
	return pattern === name;
}

function ruleMatches(rule: Rule, name: string): boolean {
	return (rule.matchPackageNames ?? []).some((pattern) => matches(pattern, name));
}

function days(age: string): number {
	const match = /^(\d+) (day|days|week|weeks|hour|hours)$/u.exec(age);
	if (!match) {
		return Number.NaN;
	}
	const n = Number(match[1]);
	if (match[2].startsWith("week")) {
		return n * 7;
	}
	return match[2].startsWith("hour") ? n / 24 : n;
}

const GROUPED = RULES.filter((rule) => rule.groupName);
const NAMED_PATTERNS = RULES.flatMap((rule) =>
	(rule.matchPackageNames ?? []).map((pattern) => ({ rule, pattern })),
).filter(({ pattern }) => pattern !== "*");

describe(".github/renovate.json: shape", () => {
	it("declares the schema so editors validate it", () => {
		expect(CONFIG.$schema).toBe("https://docs.renovatebot.com/renovate-schema.json");
	});

	it("starts from the recommended preset", () => {
		expect(CONFIG.extends[0]).toBe("config:recommended");
	});

	it("pins GitHub Actions to digests with a semver comment, as the workflows do", () => {
		expect(CONFIG.extends).toContain("helpers:pinGitHubActionDigestsToSemver");
	});

	it("keeps Vite+ packages together through the maintained preset", () => {
		expect(CONFIG.extends).toContain("group:vitePlus");
	});

	it("uses a conventional-commit type that the commit-msg hook accepts", () => {
		const preset = CONFIG.extends.find((entry) => entry.startsWith(":semanticCommit"));
		expect(preset).toBe(":semanticCommitTypeAll(chore)");
	});

	it("only extends presets (no stray strings)", () => {
		for (const entry of CONFIG.extends) {
			expect(entry, entry).toMatch(/^(?:config|helpers|group|schedule|:)[\w:()-]*$/u);
		}
	});

	it("runs in UTC so schedules mean the same thing on every machine", () => {
		expect(CONFIG.timezone).toBe("UTC");
	});

	it("batches updates into one quiet weekly window", () => {
		expect(CONFIG.schedule).toStrictEqual(["before 6am on monday"]);
	});

	it("refreshes the lockfile monthly", () => {
		expect(CONFIG.lockFileMaintenance?.enabled).toBe(true);
		expect(CONFIG.lockFileMaintenance?.schedule).toStrictEqual([
			"before 6am on the first day of the month",
		]);
	});

	it("limits concurrent PRs to a reviewable number", () => {
		expect(CONFIG.prConcurrentLimit).toBeGreaterThanOrEqual(1);
		expect(CONFIG.prConcurrentLimit).toBeLessThanOrEqual(10);
	});

	it("labels and un-schedules vulnerability alerts so fixes are not delayed to Monday", () => {
		expect(CONFIG.vulnerabilityAlerts?.labels).toContain("security");
		expect(CONFIG.vulnerabilityAlerts?.schedule).toStrictEqual(["at any time"]);
	});

	it("uses only top-level keys that Renovate knows (guards against typos)", () => {
		const known = new Set([
			"$schema",
			"extends",
			"timezone",
			"schedule",
			"lockFileMaintenance",
			"prConcurrentLimit",
			"packageRules",
			"vulnerabilityAlerts",
			"labels",
			"automerge",
			"rangeStrategy",
			"ignorePaths",
			"enabledManagers",
		]);
		expect(Object.keys(CONFIG).filter((key) => !known.has(key))).toStrictEqual([]);
	});

	it("contains no AI/model names or co-author text", () => {
		const text = JSON.stringify(CONFIG).toLowerCase();
		for (const word of ["co-authored-by", "claude", "anthropic", "copilot", "gemini", "codex"]) {
			expect(text, word).not.toContain(word);
		}
	});
});

describe(".github/renovate.json: package rules", () => {
	it("has rules", () => {
		expect(RULES.length).toBeGreaterThanOrEqual(5);
	});

	it.each(RULES.map((rule, index) => [index + 1, rule] as const))(
		"rule %i explains itself and matches something",
		(_index, rule) => {
			expect(rule.description, JSON.stringify(rule)).toMatch(/\S{4,}/u);
			expect((rule.matchPackageNames ?? rule.matchManagers ?? []).length).toBeGreaterThan(0);
		},
	);

	it.each(RULES.map((rule, index) => [index + 1, rule] as const))(
		"rule %i waits at least a week before adopting a release",
		(_index, rule) => {
			expect(days(rule.minimumReleaseAge ?? "0 days")).toBeGreaterThanOrEqual(7);
		},
	);

	it("applies the release-age delay to every package, not only to the groups", () => {
		const catchAll = RULES.find((rule) => rule.matchPackageNames?.includes("*"));
		expect(days(catchAll?.minimumReleaseAge ?? "0 days")).toBeGreaterThanOrEqual(7);
	});

	it("parses every release-age value (a typo would silently disable the delay)", () => {
		for (const rule of RULES) {
			expect(Number.isNaN(days(rule.minimumReleaseAge ?? "7 days")), rule.description).toBe(false);
		}
	});

	it("never automerges a major update", () => {
		for (const rule of RULES.filter((r) => r.automerge)) {
			expect(rule.matchUpdateTypes, rule.description).toBeDefined();
			expect(rule.matchUpdateTypes, rule.description).not.toContain("major");
		}
	});

	it("only automerges minor, patch and digest updates", () => {
		const allowed = new Set(["minor", "patch", "digest"]);
		for (const rule of RULES.filter((r) => r.automerge)) {
			for (const type of rule.matchUpdateTypes ?? []) {
				expect(allowed.has(type), `${rule.description}: ${type}`).toBe(true);
			}
		}
	});

	it("never automerges the framework, the CMS, React or the runtime", () => {
		const critical = [
			"astro",
			"emdash",
			"react",
			"react-dom",
			"@astrojs/cloudflare",
			"@emdash-cms/cloudflare",
		];
		for (const rule of RULES.filter((r) => r.automerge)) {
			for (const name of critical) {
				expect(ruleMatches(rule, name), `${rule.description} matches ${name}`).toBe(false);
			}
		}
	});

	it("automerges GitHub Actions only through the github-actions manager", () => {
		const rule = RULES.find((r) => r.matchManagers?.includes("github-actions"));
		expect(rule?.automerge).toBe(true);
		expect(rule?.matchManagers).toStrictEqual(["github-actions"]);
	});

	it("compiles every regular-expression pattern", () => {
		for (const { pattern } of NAMED_PATTERNS.filter((p) => p.pattern.startsWith("/"))) {
			expect(pattern.endsWith("/"), pattern).toBe(true);
			expect(() => compile(pattern.slice(1, -1)), pattern).not.toThrow();
		}
	});

	it("only names real packages: every pattern matches at least one dependency", () => {
		const dead = NAMED_PATTERNS.filter(
			({ pattern }) => !ALL_DEPENDENCY_NAMES.some((name) => matches(pattern, name)),
		).map(({ pattern }) => pattern);
		expect(dead).toStrictEqual([]);
	});

	it("gives each group a unique name", () => {
		const names = GROUPED.map((rule) => rule.groupName);
		expect(new Set(names).size).toBe(names.length);
	});

	it("never puts one dependency in two groups", () => {
		const clashes = ALL_DEPENDENCY_NAMES.flatMap((name) => {
			const groups = GROUPED.filter((rule) => ruleMatches(rule, name)).map(
				(rule) => rule.groupName,
			);
			return groups.length > 1 ? [`${name}: ${groups.join(" + ")}`] : [];
		});
		expect(clashes).toStrictEqual([]);
	});

	it("keeps the framework group complete: astro, its integrations, emdash and its plugins", () => {
		const framework = GROUPED.find((rule) => rule.groupName === "astro and emdash");
		for (const name of ALL_DEPENDENCY_NAMES.filter(
			(n) =>
				n === "astro" ||
				n === "emdash" ||
				n.startsWith("@astrojs/") ||
				n.startsWith("@emdash-cms/"),
		)) {
			expect(ruleMatches(framework ?? {}, name), name).toBe(true);
		}
	});

	it("groups React and React DOM so their exact pins move together", () => {
		const react = GROUPED.find((rule) => rule.groupName === "react");
		expect(react?.matchPackageNames?.toSorted()).toStrictEqual(["react", "react-dom"]);
		expect(PKG.dependencies.react).toBe(PKG.dependencies["react-dom"]);
	});

	it("groups every Cloudflare package in one place", () => {
		const cloudflare = GROUPED.find((rule) => rule.groupName === "cloudflare");
		for (const name of ALL_DEPENDENCY_NAMES.filter(
			(n) => n.startsWith("@cloudflare/") || n === "wrangler" || n === "cf",
		)) {
			expect(ruleMatches(cloudflare ?? {}, name), name).toBe(true);
		}
	});

	it("leaves the Vite+ toolchain to the vitePlus preset (our rules must not split it)", () => {
		for (const name of ["vite-plus", "vite"]) {
			expect(
				GROUPED.filter((rule) => ruleMatches(rule, name)).map((r) => r.groupName),
				name,
			).toStrictEqual([]);
		}
	});

	it("describes the catch-all rule as supply-chain hygiene", () => {
		const catchAll = RULES.find((rule) => rule.matchPackageNames?.includes("*"));
		expect(catchAll?.description).toContain("supply-chain");
	});
});

describe(".github/renovate.json: consistency with the repository", () => {
	it("agrees with CI that GitHub Actions are pinned to full SHAs (so the pin helper has work to do)", () => {
		const pinned = loadWorkflows()
			.flatMap((wf) => wf.text.split("\n"))
			.filter((line) => line.includes("uses:") && !line.includes("./"));
		expect(pinned.length).toBeGreaterThan(5);
		for (const line of pinned) {
			expect(line, line).toMatch(/@[0-9a-f]{40}\s+#\s*v\d/u);
		}
	});

	it("manages a package manager Renovate supports (bun) with a pinned version", () => {
		expect(PKG.packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/u);
	});

	it("lets lockfile maintenance work: a bun.lock exists", () => {
		const result = run("git", ["ls-files", "bun.lock"], { cwd: fromRoot() });
		expect(result.stdout.trim()).toBe("bun.lock");
	});
});

const VALIDATE = process.env.RENOVATE_VALIDATE === "1";
if (!VALIDATE) {
	console.warn(
		"SKIPPED the real Renovate validator: set RENOVATE_VALIDATE=1 (downloads `renovate`).",
	);
}

describe.skipIf(!VALIDATE || !hasBinary("bunx"))("renovate-config-validator", () => {
	it("accepts .github/renovate.json", () => {
		const result = run(
			"bunx",
			["--package", "renovate", "renovate-config-validator", ".github/renovate.json"],
			{
				cwd: fromRoot(),
				timeout: 170_000,
			},
		);
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	}, 180_000);

	it("rejects a config with a typo in a rule key (the validator really validates)", () => {
		const result = run(
			"bunx",
			[
				"--package",
				"renovate",
				"renovate-config-validator",
				"--strict",
				"tests/tooling/fixtures/renovate-invalid.json5",
			],
			{ cwd: fromRoot(), timeout: 170_000 },
		);
		expect(result.status).not.toBe(0);
	}, 180_000);
});
