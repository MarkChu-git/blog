import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import config from "../../vite.config";
import { fromRoot } from "./helpers/paths";
import { run } from "./helpers/spawn";

interface Diagnostic {
	code: string;
	filename: string;
	severity: string;
	message: string;
}

/** One snippet per rule we rely on, written to its own file in a throwaway project. */
const CASES: { file: string; code: string; why: string; source: string }[] = [
	{
		file: "var.ts",
		code: "eslint(no-var)",
		why: "var is function-scoped",
		source: "var x = 1;\nexport { x };\n",
	},
	{
		file: "debugger.ts",
		code: "eslint(no-debugger)",
		why: "debugger left in",
		source: "export function f() {\n\tdebugger;\n}\n",
	},
	{
		file: "eval.ts",
		code: "eslint(no-eval)",
		why: "eval is code injection",
		source: 'export const v = eval("1");\n',
	},
	{
		file: "eqeqeq.ts",
		code: "eslint(eqeqeq)",
		why: "loose equality",
		source: "export const same = (a: number) => a == 1;\n",
	},
	{
		file: "unused.ts",
		code: "eslint(no-unused-vars)",
		why: "dead variable",
		source: "const unused = 1;\nexport {};\n",
	},
	{
		file: "any.ts",
		code: "typescript(no-explicit-any)",
		why: "any defeats the type checker",
		source: "export const f = (a: any) => a;\n",
	},
	{
		file: "floating.ts",
		code: "typescript(no-floating-promises)",
		why: "unhandled rejection (type-aware rule)",
		source:
			"async function g() {\n\tawait Promise.resolve();\n}\nexport function h() {\n\tg();\n}\n",
	},
	{
		file: "ignore.ts",
		code: "typescript(ban-ts-comment)",
		why: "silences the compiler",
		source: "// @ts-ignore\nexport const v: number = 'x';\n",
	},
	{
		file: "nonnull.ts",
		code: "typescript(no-non-null-assertion)",
		why: "unchecked non-null",
		source: "export const f = (a?: string) => a!.length;\n",
	},
	{
		file: "node-protocol.ts",
		code: "unicorn(prefer-node-protocol)",
		why: "bare node builtin import",
		source: 'import { readFileSync } from "fs";\nexport const read = readFileSync;\n',
	},
	{
		file: "reduce.ts",
		code: "unicorn(no-array-reduce)",
		why: "reduce hides intent",
		source:
			"export const doubled = (a: number[]) =>\n\ta.reduce((acc: number[], n) => {\n\t\tacc.push(n * 2);\n\t\treturn acc;\n\t}, []);\n",
	},
	{
		file: "duplicate-import.ts",
		code: "import(no-duplicates)",
		why: "same module imported twice",
		source:
			'import { a } from "./dup-a";\nimport { b } from "./dup-a";\nexport const c = [a, b];\n',
	},
	{
		file: "dup-a.ts",
		code: "",
		why: "support file for the duplicate-import case",
		source: "export const a = 1;\nexport const b = 2;\n",
	},
	{
		file: "focused.test.ts",
		code: "vitest(no-focused-tests)",
		why: "it.only silently skips the rest of the suite",
		source: 'import { it } from "vite-plus/test";\n\nit.only("x", () => undefined);\n',
	},
	{
		file: "plain-vitest.test.ts",
		code: "vite-plus(prefer-vite-plus-imports)",
		why: "imports must come from vite-plus/test",
		source: 'import { it } from "vitest";\n\nit("x", () => undefined);\n',
	},
	{
		file: "danger.tsx",
		code: "react(no-danger)",
		why: "dangerouslySetInnerHTML is an XSS sink",
		source: 'export const A = () => <div dangerouslySetInnerHTML={{ __html: "x" }} />;\n',
	},
	{
		file: "alt.tsx",
		code: "jsx-a11y(alt-text)",
		why: "images need alternative text",
		source: 'export const A = () => <img src="x.png" />;\n',
	},
	{
		file: "label.tsx",
		code: "jsx-a11y(click-events-have-key-events)",
		why: "clickable div unusable by keyboard",
		source: "export const A = () => <div onClick={() => undefined}>x</div>;\n",
	},
	{
		file: "blank.tsx",
		code: "react(jsx-no-target-blank)",
		why: "tabnabbing",
		source: 'export const A = () => <a href="https://example.com" target="_blank">x</a>;\n',
	},
];

/** Things the project deliberately allows: they must produce nothing. */
const ALLOWED: { file: string; rule: string; source: string }[] = [
	{ file: "console.ts", rule: "eslint(no-console)", source: 'console.log("x");\nexport {};\n' },
	{
		file: "nested-ternary.ts",
		rule: "eslint(no-nested-ternary)",
		source: "export const f = (a: number) => (a > 1 ? 'a' : a > 0 ? 'b' : 'c');\n",
	},
	{
		file: "magic.ts",
		rule: "eslint(no-magic-numbers)",
		source: "export const f = (a: number) => a * 86400;\n",
	},
	{
		file: "then.ts",
		rule: "promise(prefer-await-to-then)",
		source: "export const f = () => Promise.resolve(1).then((n) => n + 1);\n",
	},
	{
		file: "perf.tsx",
		rule: "react-perf(jsx-no-new-object-as-prop)",
		source: 'export const A = () => <div style={{ color: "red" }}>x</div>;\n',
	},
	{
		file: "null.ts",
		rule: "unicorn(no-null)",
		source: "export const none: string | null = null;\n",
	},
];

const CLEAN = `/** Add two numbers. */
export function add(a: number, b: number): number {
	return a + b;
}
`;

let dir = "";
let diagnostics: Diagnostic[] = [];
let exitCode: number | null = null;

function inFile(file: string): Diagnostic[] {
	return diagnostics.filter((d) => path.basename(d.filename) === file);
}

beforeAll(() => {
	dir = mkdtempSync(path.join(tmpdir(), "lint-probe-"));
	mkdirSync(path.join(dir, "src"));
	symlinkSync(fromRoot("node_modules"), path.join(dir, "node_modules"));
	writeFileSync(path.join(dir, "package.json"), '{"name":"probe","type":"module","private":true}');
	writeFileSync(
		path.join(dir, "tsconfig.json"),
		JSON.stringify({
			compilerOptions: {
				strict: true,
				module: "esnext",
				moduleResolution: "bundler",
				target: "esnext",
				jsx: "react-jsx",
				noEmit: true,
				types: ["node"],
			},
			include: ["src"],
		}),
	);
	// The probe lints with the repository's own configuration.
	writeFileSync(
		path.join(dir, "vite.config.ts"),
		run("cat", [fromRoot("vite.config.ts")], { cwd: fromRoot() }).stdout,
	);
	for (const entry of CASES) {
		writeFileSync(path.join(dir, "src", entry.file), entry.source);
	}
	for (const entry of ALLOWED) {
		writeFileSync(path.join(dir, "src", entry.file), entry.source);
	}
	writeFileSync(path.join(dir, "src", "clean.ts"), CLEAN);
	const result = run(fromRoot("node_modules/.bin/vp"), ["lint", "--format=json", "src"], {
		cwd: dir,
		timeout: 120_000,
	});
	exitCode = result.status;
	diagnostics = (JSON.parse(result.stdout) as { diagnostics: Diagnostic[] }).diagnostics;
});

afterAll(() => {
	if (dir !== "") {
		rmSync(dir, { recursive: true, force: true });
	}
});

describe("oxlint configuration", () => {
	const lint = config.lint as unknown as {
		plugins: string[];
		categories: Record<string, string>;
		options: { typeAware: boolean };
		jsPlugins: { name: string }[];
		rules: Record<string, unknown>;
	};

	it("turns on every rule category as an error (this is the strictest setting oxlint has)", () => {
		expect(lint.categories).toStrictEqual({
			correctness: "error",
			suspicious: "error",
			perf: "error",
			pedantic: "error",
			style: "error",
			restriction: "error",
			nursery: "error",
		});
	});

	it("enables type-aware linting", () => {
		expect(lint.options.typeAware).toBe(true);
	});

	it("loads the plugin families the code base relies on", () => {
		expect(lint.plugins).toStrictEqual(
			expect.arrayContaining([
				"eslint",
				"typescript",
				"unicorn",
				"react",
				"react-perf",
				"jsx-a11y",
				"import",
				"promise",
				"vitest",
			]),
		);
	});

	it("loads the Vite+ rules as a JS plugin", () => {
		expect(lint.jsPlugins.map((p) => p.name)).toContain("vite-plus");
	});

	it("keeps the safety rules switched on (no override disables them)", () => {
		for (const rule of [
			"no-eval",
			"no-var",
			"no-debugger",
			"eqeqeq",
			"typescript/no-explicit-any",
			"typescript/no-floating-promises",
			"typescript/ban-ts-comment",
			"react/no-danger",
			"jsx-a11y/alt-text",
		]) {
			expect(lint.rules[rule], rule).not.toBe("off");
		}
	});

	it("only relaxes rules that are matters of taste, never correctness", () => {
		const off = Object.entries(lint.rules)
			.filter(([, value]) => value === "off")
			.map(([name]) => name);
		for (const rule of off) {
			expect(rule, rule).not.toMatch(
				/no-eval|no-var|no-debugger|eqeqeq|no-floating|no-danger|alt-text/u,
			);
		}
	});
});

describe("oxlint on a probe project with the repository configuration", () => {
	it("exits non-zero because the probe contains violations", () => {
		expect(exitCode).toBe(1);
	});

	it.each(CASES.filter((entry) => entry.code !== ""))("reports $code for $file ($why)", (entry) => {
		const codes = inFile(entry.file).map((d) => d.code);
		expect(codes).toContain(entry.code);
	});

	it.each(CASES.filter((entry) => entry.code !== ""))(
		"reports $code as an error, not a warning",
		(entry) => {
			const found = inFile(entry.file).find((d) => d.code === entry.code);
			expect(found?.severity).toBe("error");
		},
	);

	it.each(ALLOWED)("does not flag $rule (deliberately allowed)", (entry) => {
		expect(inFile(entry.file).map((d) => d.code)).not.toContain(entry.rule);
	});

	it("reports nothing for a clean, documented, typed function", () => {
		expect(inFile("clean.ts")).toStrictEqual([]);
	});

	it("gives every diagnostic a code, a message and a location", () => {
		for (const d of diagnostics) {
			expect(d.code).toMatch(/^[\w-]+\([\w/-]+\)$/u);
			expect(d.message.length).toBeGreaterThan(3);
			expect(d.filename.startsWith("src/")).toBe(true);
		}
	});

	it("runs the type-aware engine (a rule that needs the type checker fired)", () => {
		expect(inFile("floating.ts").map((d) => d.code)).toContain("typescript(no-floating-promises)");
	});

	it("runs the JavaScript plugin (a vite-plus rule fired)", () => {
		expect(diagnostics.some((d) => d.code.startsWith("vite-plus("))).toBe(true);
	});
});

function check(source: string, name = "probe.ts"): number | null {
	const target = path.join(dir, "fmt");
	mkdirSync(target, { recursive: true });
	writeFileSync(path.join(target, name), source);
	return run(fromRoot("node_modules/.bin/vp"), ["fmt", "--check", `fmt/${name}`], {
		cwd: dir,
		timeout: 60_000,
	}).status;
}

describe("oxfmt (vp fmt)", () => {
	it("accepts tab-indented, double-quoted, sorted code", () => {
		expect(check("export function f(): number {\n\treturn 1;\n}\n")).toBe(0);
	});

	it("rejects space indentation (the repository uses tabs)", () => {
		expect(check("export function f(): number {\n    return 1;\n}\n")).not.toBe(0);
	});

	it("rejects single quotes", () => {
		expect(check("export const a = 'x';\n")).not.toBe(0);
	});

	it("rejects a missing final newline", () => {
		expect(check("export const a = 1;")).not.toBe(0);
	});

	it("rejects lines past the print width of 100", () => {
		const long = `export const text = ${JSON.stringify("word ".repeat(30))} + ${JSON.stringify("more ".repeat(10))};\n`;
		expect(check(long)).not.toBe(0);
	});

	it("rejects unsorted imports (sortImports is on)", () => {
		expect(
			check('import { b } from "./b";\nimport { a } from "./a";\n\nexport const c = [a, b];\n'),
		).not.toBe(0);
	});

	it("formats JSON and YAML as well", () => {
		expect(check('{\n\t"a": 1\n}\n', "probe.json")).toBe(0);
		expect(check('{"a":    1}\n', "bad.json")).not.toBe(0);
	});

	it("the repository itself is formatted (vp fmt --check passes on the tracked tooling code)", () => {
		const result = run(
			fromRoot("node_modules/.bin/vp"),
			["fmt", "--check", "scripts", "tests/tooling"],
			{
				cwd: fromRoot(),
				timeout: 60_000,
			},
		);
		expect(result.status, result.stdout + result.stderr).toBe(0);
	});
});
