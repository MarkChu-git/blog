import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { requireBinaryOrSkip } from "./helpers/availability";
import { fromRoot } from "./helpers/paths";
import {
	annotations,
	fixturesFor,
	loadRules,
	ruleFiles,
	scanTree,
	semgrepTest,
	type TestRun,
} from "./helpers/semgrep";
import { hasBinary, run } from "./helpers/spawn";

const HAVE_SEMGREP = requireBinaryOrSkip(
	hasBinary("semgrep"),
	"semgrep",
	"pip install semgrep==1.190.0",
);

const FILES = ruleFiles();
const ALL_RULES: (ReturnType<typeof loadRules>[number] & { stem: string })[] = [];
for (const stem of FILES) {
	for (const rule of loadRules(stem)) {
		ALL_RULES.push({ ...rule, stem });
	}
}
const SEVERITIES = new Set(["ERROR", "WARNING", "INFO"]);

describe("semgrep rule files: static quality", () => {
	it("has at least the two rule files (TypeScript and Astro)", () => {
		expect(FILES).toStrictEqual(expect.arrayContaining(["site", "site-astro"]));
	});

	it("has a healthy number of custom rules", () => {
		expect(ALL_RULES.length).toBeGreaterThanOrEqual(20);
	});

	it("gives every rule a unique id", () => {
		const ids = ALL_RULES.map((rule) => rule.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it.each(ALL_RULES.map((rule) => [rule.id, rule] as const))(
		"%s has well-formed metadata",
		(_id, rule) => {
			expect(rule.id).toMatch(/^site\.[a-z0-9]+(?:-[a-z0-9]+)*$/u);
			expect(SEVERITIES.has(rule.severity)).toBe(true);
			expect(rule.languages.length).toBeGreaterThan(0);
			// A message has to tell the reader what to do instead.
			expect(rule.message.trim().length).toBeGreaterThanOrEqual(30);
		},
	);

	it("keeps TypeScript rules and generic Astro rules in separate files", () => {
		for (const rule of ALL_RULES) {
			const generic = rule.languages.includes("generic");
			expect(rule.stem.endsWith("astro")).toBe(generic);
		}
	});

	it("scopes every generic rule to .astro files", () => {
		for (const rule of ALL_RULES.filter((r) => r.languages.includes("generic"))) {
			expect(rule.paths?.include).toStrictEqual(["*.astro"]);
		}
	});

	it("scopes project-specific rules to src/ and plugins/ so scripts and tests are not flagged", () => {
		const scoped = [
			"site.no-process-env",
			"site.no-node-builtins-in-worker",
			"site.no-math-random-for-ids",
			"site.no-unguarded-web-storage",
			"site.no-console-log",
			"site.no-hardcoded-dev-or-platform-url",
			"site.no-insecure-http-url",
			"site.fetch-without-ok-check",
		];
		for (const id of scoped) {
			const rule = ALL_RULES.find((r) => r.id === id);
			expect(rule?.paths?.include, id).toStrictEqual(["src/**", "plugins/**"]);
		}
	});

	it("excludes the vendored ReactBits sources from the XSS rules", () => {
		for (const id of ["site.no-inner-html", "site.no-dangerously-set-inner-html"]) {
			expect(ALL_RULES.find((r) => r.id === id)?.paths?.exclude).toContain("src/ui/vendor/**");
		}
	});
});

describe("semgrep fixtures: every rule is exercised both ways", () => {
	it.each(FILES)("%s has fixture files", (stem) => {
		expect(fixturesFor(stem).length).toBeGreaterThan(0);
	});

	it.each(ALL_RULES.map((rule) => [rule.id, rule.stem] as const))(
		"%s has a `ruleid:` (must fire) and an `ok:` (must stay quiet) annotation",
		(id, stem) => {
			const notes = annotations(stem).filter((a) => a.rule === id);
			expect(notes.filter((a) => a.kind === "ruleid").length).toBeGreaterThanOrEqual(1);
			expect(notes.filter((a) => a.kind === "ok").length).toBeGreaterThanOrEqual(1);
		},
	);

	it.each(FILES)("%s fixtures only annotate rules that exist (no typos)", (stem) => {
		const known = new Set(loadRules(stem).map((rule) => rule.id));
		for (const note of annotations(stem)) {
			expect(
				known.has(note.rule),
				`${note.file}:${note.line} names unknown rule ${note.rule}`,
			).toBe(true);
		}
	});

	it("covers the rules with at least three positive examples where the pattern has variants", () => {
		const variants = [
			"site.no-inner-html",
			"site.no-eval",
			"site.no-math-random-for-ids",
			"site.no-unguarded-web-storage",
			"site.no-hardcoded-dev-or-platform-url",
			"site.no-node-builtins-in-worker",
		];
		const all = FILES.flatMap((stem) => annotations(stem));
		for (const id of variants) {
			const count = all.filter((a) => a.rule === id && a.kind === "ruleid").length;
			expect(count, id).toBeGreaterThanOrEqual(3);
		}
	});
});

describe.skipIf(!HAVE_SEMGREP)("semgrep --test: rules fire exactly where annotated", () => {
	const results = new Map<string, TestRun>();
	for (const stem of FILES) {
		// Computed lazily on first use so a skipped suite never spawns semgrep.
		results.set(stem, undefined as unknown as TestRun);
	}
	function resultFor(stem: string): TestRun {
		let current = results.get(stem);
		if (!current) {
			current = semgrepTest(stem);
			results.set(stem, current);
		}
		return current;
	}

	it.each(FILES)("%s: semgrep --test exits cleanly with no rule errors", (stem) => {
		const result = resultFor(stem);
		expect(result.configWithErrors).toStrictEqual([]);
		expect(result.configMissingTests).toStrictEqual([]);
	});

	it.each(ALL_RULES.map((rule) => [rule.id, rule.stem] as const))(
		"%s: reported lines equal annotated lines",
		(id, stem) => {
			const check = resultFor(stem).checks[id];
			expect(check, `semgrep did not report on ${id}`).toBeDefined();
			expect(check.errors).toStrictEqual([]);
			for (const [file, match] of Object.entries(check.matches)) {
				expect(match.reported_lines, file).toStrictEqual(match.expected_lines);
			}
			expect(check.passed).toBe(true);
		},
	);

	it("every annotated `ruleid` line is really expected by semgrep (annotations are being read)", () => {
		for (const stem of FILES) {
			const expected = new Set(
				annotations(stem)
					.filter((a) => a.kind === "ruleid")
					.map((a) => a.rule),
			);
			const reported = new Set(
				Object.entries(resultFor(stem).checks)
					.filter(([, check]) =>
						Object.values(check.matches).some((m) => m.expected_lines.length > 0),
					)
					.map(([id]) => id),
			);
			expect([...reported].toSorted()).toStrictEqual([...expected].toSorted());
		}
	});
});

interface ScopeCase {
	rule: string;
	path: string;
	content: string;
	fires: boolean;
}

const SCOPE_CASES: ScopeCase[] = [
	{
		rule: "site.no-process-env",
		path: "src/a.ts",
		content: "export const a = process.env.X;\n",
		fires: true,
	},
	{
		rule: "site.no-process-env",
		path: "plugins/p/src/a.ts",
		content: "export const a = process.env.X;\n",
		fires: true,
	},
	{
		rule: "site.no-process-env",
		path: "scripts/a.ts",
		content: "export const a = process.env.X;\n",
		fires: false,
	},
	{
		rule: "site.no-process-env",
		path: "tests/a.ts",
		content: "export const a = process.env.X;\n",
		fires: false,
	},
	{
		rule: "site.no-process-env",
		path: "playwright.config.ts",
		content: "export const a = process.env.X;\n",
		fires: false,
	},
	{ rule: "site.no-console-log", path: "src/a.ts", content: "console.log(1);\n", fires: true },
	{ rule: "site.no-console-log", path: "scripts/a.ts", content: "console.log(1);\n", fires: false },
	{
		rule: "site.no-console-log",
		path: "tests/e2e/a.ts",
		content: "console.log(1);\n",
		fires: false,
	},
	{ rule: "site.no-inner-html", path: "src/a.ts", content: "el.innerHTML = x;\n", fires: true },
	{ rule: "site.no-inner-html", path: "scripts/a.ts", content: "el.innerHTML = x;\n", fires: true },
	{
		rule: "site.no-inner-html",
		path: "src/ui/vendor/a.ts",
		content: "el.innerHTML = x;\n",
		fires: false,
	},
	{ rule: "site.no-eval", path: "src/ui/vendor/a.ts", content: "eval(x);\n", fires: true },
	{
		rule: "site.no-hardcoded-secret",
		path: "src/a.ts",
		content: 'const apiToken = "xxxxxxxxxxxxxxxxxxxxxxxx";\n',
		fires: true,
	},
	{
		rule: "site.no-hardcoded-secret",
		path: "scripts/a.ts",
		content: 'const apiToken = "xxxxxxxxxxxxxxxxxxxxxxxx";\n',
		fires: true,
	},
	{
		rule: "site.no-hardcoded-secret",
		path: "tests/a.ts",
		content: 'const apiToken = "xxxxxxxxxxxxxxxxxxxxxxxx";\n',
		fires: false,
	},
	{
		rule: "site.no-hardcoded-secret",
		path: "src/ui/vendor/a.ts",
		content: 'const apiToken = "xxxxxxxxxxxxxxxxxxxxxxxx";\n',
		fires: false,
	},
	{
		rule: "site.no-set-html-in-astro",
		path: "src/pages/a.astro",
		content: "<div set:html={x} />\n",
		fires: true,
	},
	{
		rule: "site.no-set-html-in-astro",
		path: "src/pages/a.tsx",
		content: "const a = 'set:html={x}';\n",
		fires: false,
	},
	{
		rule: "site.astro-no-img-without-alt",
		path: "src/pages/a.astro",
		content: '<img src="/a.png" />\n',
		fires: true,
	},
	{
		rule: "site.astro-no-img-without-alt",
		path: "src/pages/a.md",
		content: '<img src="/a.png" />\n',
		fires: false,
	},
	{
		rule: "site.fetch-without-ok-check",
		path: "src/a.ts",
		content: 'async function f() {\n\tconst r = await fetch("/a");\n\treturn r.json();\n}\n',
		fires: true,
	},
	{
		rule: "site.fetch-without-ok-check",
		path: "scripts/a.ts",
		content: 'async function f() {\n\tconst r = await fetch("/a");\n\treturn r.json();\n}\n',
		fires: false,
	},
];

describe.skipIf(!HAVE_SEMGREP)("semgrep path scoping on a scratch tree", () => {
	let findings: ReturnType<typeof scanTree> | undefined;
	/** Each case gets its own file: `src/a.ts` becomes `src/a-3.ts`. */
	function fileFor(index: number): string {
		const { dir, name, ext } = path.parse(SCOPE_CASES[index].path);
		return path.join(dir, `${name}-${index}${ext}`);
	}
	function scan() {
		findings ??= scanTree(Object.fromEntries(SCOPE_CASES.map((c, i) => [fileFor(i), c.content])));
		return findings;
	}

	it.each(
		SCOPE_CASES.map(
			(c, i) => [`${c.rule} ${c.fires ? "fires" : "is silent"} in ${c.path}`, c, i] as const,
		),
	)("%s", (_label, scope, index) => {
		const hit = scan().some((f) => f.rule === scope.rule && f.path === fileFor(index));
		expect(hit).toBe(scope.fires);
	});
});

describe.skipIf(!HAVE_SEMGREP)("semgrep on this repository", () => {
	it("is clean under the project's own rules (offline, no registry packs)", () => {
		const result = run(
			"semgrep",
			[
				"scan",
				"--config",
				".semgrep",
				"--error",
				"--metrics=off",
				"--quiet",
				"--disable-version-check",
			],
			{
				cwd: fromRoot(),
				timeout: 180_000,
			},
		);
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});
});

describe("semgrep wiring (scripts, CI, ignore files)", () => {
	const script = readFileSync(fromRoot("scripts/semgrep.sh"), "utf8");
	const ci = readFileSync(fromRoot(".github/workflows/ci.yml"), "utf8");
	const scheduled = readFileSync(fromRoot(".github/workflows/scheduled.yml"), "utf8");
	const ignore = readFileSync(fromRoot(".semgrepignore"), "utf8");

	it("scripts/semgrep.sh loads the whole .semgrep directory, so a new rule file is never forgotten", () => {
		expect(script).toMatch(/--config \.semgrep\/?(?:\s|\\|$)/u);
	});

	it("fails the run on any finding and never sends metrics", () => {
		expect(script).toContain("--error");
		expect(script).toContain("--metrics=off");
	});

	it("uses strict shell options", () => {
		expect(script).toContain("set -euo pipefail");
	});

	it("runs the registry packs for TypeScript, React, XSS and secrets", () => {
		for (const pack of ["p/typescript", "p/react", "p/xss", "p/secrets", "p/owasp-top-ten"]) {
			expect(script).toContain(`--config ${pack}`);
		}
	});

	it("pins the same Semgrep version in the PR workflow and the scheduled one", () => {
		const pin = /semgrep==(\d+\.\d+\.\d+)/u;
		const a = pin.exec(ci)?.[1];
		const b = pin.exec(scheduled)?.[1];
		expect(a).toBeDefined();
		expect(a).toBe(b);
	});

	it("does not scan the intentionally-vulnerable fixtures", () => {
		expect(ignore).toContain("tests/tooling/fixtures/");
	});

	it("does not scan generated or vendored directories", () => {
		for (const dir of ["node_modules/", ".cloudflare/", ".astro/", "src/ui/vendor/"]) {
			expect(ignore).toContain(dir);
		}
	});
});
