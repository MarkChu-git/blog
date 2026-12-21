import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vite-plus/test";

import {
	evaluate,
	identifiers,
	type Installed,
	licenseOf,
	nameMatches,
	type Policy,
	productionClosure,
	satisfies,
} from "../../scripts/check-licenses";
import { fromRoot } from "./helpers/paths";
import { PKG, readJson } from "./helpers/pkg";
import { run } from "./helpers/spawn";

const POLICY = readJson("scripts/license-policy.json") as Policy & { _doc: string };
const ALLOWED = new Set(POLICY.allowed);

function installed(name: string, license: string, version = "1.0.0"): Installed {
	return { name, version, license, dir: `/x/${name}` };
}

const SMALL: Policy = {
	allowed: ["MIT", "ISC", "Apache-2.0"],
	denied: ["GPL", "AGPL"],
	exemptPackages: ["@local/own"],
	reviewed: [],
};

describe("satisfies: SPDX expressions", () => {
	const allowed = new Set(["MIT", "ISC", "Apache-2.0", "BSD-3-Clause"]);

	it.each([
		["MIT", true],
		["ISC", true],
		["GPL-3.0-only", false],
		["Unknown", false],
		["", false],
	])("single identifier %s -> %s", (expression, expected) => {
		expect(satisfies(expression, allowed)).toBe(expected);
	});

	it.each([
		["MIT OR GPL-3.0-only", true],
		["GPL-3.0-only OR MIT", true],
		["GPL-3.0-only OR AGPL-3.0-only", false],
		["MIT OR ISC OR GPL-2.0-only", true],
	])("oR needs one allowed side: %s -> %s", (expression, expected) => {
		expect(satisfies(expression, allowed)).toBe(expected);
	});

	it.each([
		["MIT AND ISC", true],
		["MIT AND GPL-3.0-only", false],
		["GPL-3.0-only AND MIT", false],
		["MIT AND ISC AND Apache-2.0", true],
		["MIT AND ISC AND Zlib", false],
	])("aND needs every part allowed: %s -> %s", (expression, expected) => {
		expect(satisfies(expression, allowed)).toBe(expected);
	});

	it.each([
		["(MIT AND ISC)", true],
		["(MIT OR GPL-3.0-only) AND ISC", true],
		["(GPL-3.0-only OR AGPL-3.0-only) AND ISC", false],
		["MIT AND (GPL-3.0-only OR ISC)", true],
		["((MIT))", true],
		["MIT AND Zlib OR ISC", true],
		["Zlib AND MIT OR GPL-3.0-only", false],
	])("parentheses and precedence: %s -> %s", (expression, expected) => {
		expect(satisfies(expression, allowed)).toBe(expected);
	});

	it("judges `A WITH exception` by A", () => {
		expect(satisfies("Apache-2.0 WITH LLVM-exception", allowed)).toBe(true);
		expect(satisfies("GPL-2.0-only WITH Classpath-exception-2.0", allowed)).toBe(false);
	});

	it("treats the `+` suffix as the identifier itself", () => {
		expect(satisfies("MIT+", allowed)).toBe(true);
	});

	it.each(["(MIT", "MIT)", "MIT AND", "OR MIT", "MIT MIT", "AND", "()", "MIT OR OR ISC"])(
		"rejects the malformed expression %j",
		(expression) => {
			expect(satisfies(expression, allowed)).toBe(false);
		},
	);

	it("is case-sensitive about identifiers (SPDX ids are)", () => {
		expect(satisfies("mit", allowed)).toBe(false);
	});
});

describe("identifiers and licenseOf", () => {
	it("lists the ids of an expression without operators", () => {
		expect(identifiers("(MIT AND Zlib) OR Apache-2.0 WITH LLVM-exception")).toStrictEqual([
			"MIT",
			"Zlib",
			"Apache-2.0",
			"LLVM-exception",
		]);
	});

	it("reads a string licence", () => {
		expect(licenseOf({ license: "MIT" })).toBe("MIT");
	});

	it("reads the legacy `{ type }` object", () => {
		expect(licenseOf({ license: { type: "MIT", url: "x" } })).toBe("MIT");
	});

	it("reads the legacy `licenses` array as an OR", () => {
		expect(licenseOf({ licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] })).toBe(
			"(MIT OR Apache-2.0)",
		);
	});

	it("returns an empty string when nothing is declared", () => {
		expect(licenseOf({})).toBe("");
		expect(licenseOf({ licenses: [] })).toBe("");
	});
});

describe("evaluate", () => {
	it("passes allowed packages", () => {
		expect(
			evaluate([installed("a", "MIT"), installed("b", "(ISC OR GPL-2.0-only)")], [], SMALL),
		).toStrictEqual([]);
	});

	it("flags a licence that is neither allowed nor on the deny list as not-allowed", () => {
		const [violation] = evaluate([installed("a", "WTFPL")], [], SMALL);
		expect(violation.rule).toBe("not-allowed");
		expect(violation.message).toBe("a@1.0.0 is licensed WTFPL, which is not on the allowlist");
	});

	it("flags a copyleft licence as denied", () => {
		const [violation] = evaluate([installed("a", "AGPL-3.0-only")], [], SMALL);
		expect(violation.rule).toBe("denied");
	});

	it("flags a GPL licence with a later-version suffix", () => {
		expect(evaluate([installed("a", "GPL-2.0-or-later")], [], SMALL)[0].rule).toBe("denied");
	});

	it("flags a package without a licence", () => {
		const [violation] = evaluate([installed("a", "")], [], SMALL);
		expect(violation.rule).toBe("missing-license");
	});

	it("exempts the project's own packages", () => {
		expect(evaluate([installed("@local/own", "")], [], SMALL)).toStrictEqual([]);
	});

	it("accepts a reviewed exception only for the exact package and licence", () => {
		const policy: Policy = {
			...SMALL,
			reviewed: [
				{ package: "a", license: "LGPL-3.0-or-later", reason: "dynamically linked and unmodified" },
			],
		};
		expect(evaluate([installed("a", "LGPL-3.0-or-later")], [], policy)).toStrictEqual([]);
		expect(evaluate([installed("a", "GPL-3.0-only")], [], policy).map((v) => v.rule)).toStrictEqual(
			["denied", "stale-review"],
		);
		expect(
			evaluate([installed("b", "LGPL-3.0-or-later")], [], policy).map((v) => v.rule),
		).toStrictEqual(["not-allowed", "stale-review"]);
	});

	it("lets one review cover a family of platform builds with a trailing wildcard", () => {
		const policy: Policy = {
			...SMALL,
			reviewed: [
				{
					package: "lib-*",
					license: "LGPL-3.0-or-later",
					reason: "dynamically linked and unmodified, one package per platform",
				},
			],
		};
		const both = [
			installed("lib-x64", "LGPL-3.0-or-later"),
			installed("lib-musl", "LGPL-3.0-or-later"),
		];
		expect(evaluate(both, [], policy)).toStrictEqual([]);
		expect(
			evaluate([installed("other", "LGPL-3.0-or-later")], [], policy).map((v) => v.rule),
		).toStrictEqual(["not-allowed", "stale-review"]);
		expect(nameMatches("lib-*", "lib-")).toBe(true);
		expect(nameMatches("lib", "lib-x64")).toBe(false);
	});

	it("reports a review that matches nothing installed", () => {
		const policy: Policy = {
			...SMALL,
			reviewed: [
				{ package: "gone", license: "GPL-3.0-only", reason: "a long enough reason to be accepted" },
			],
		};
		const [violation] = evaluate([installed("a", "MIT")], [], policy);
		expect(violation.rule).toBe("stale-review");
		expect(violation.message).toContain("remove it");
	});

	it("rejects a review without a real reason", () => {
		const policy: Policy = {
			...SMALL,
			reviewed: [{ package: "a", license: "GPL-3.0-only", reason: "ok" }],
		};
		expect(evaluate([installed("a", "GPL-3.0-only")], [], policy).map((v) => v.rule)).toStrictEqual(
			["unreviewed"],
		);
	});

	it("reports dependencies that are not installed", () => {
		const [violation] = evaluate([], ["react"], SMALL);
		expect(violation.rule).toBe("not-installed");
		expect(violation.message).toContain("bun install");
	});

	it("reports every violation, not just the first", () => {
		const out = evaluate(
			[installed("a", "WTFPL"), installed("b", "GPL-3.0-only"), installed("c", "")],
			[],
			SMALL,
		);
		expect(out.map((v) => v.rule)).toStrictEqual(["not-allowed", "denied", "missing-license"]);
	});
});

const dirs: string[] = [];

afterAll(() => {
	for (const dir of dirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

function manifest(dir: string, name: string, extra: Record<string, unknown>): void {
	const target = path.join(dir, "node_modules", name);
	mkdirSync(target, { recursive: true });
	writeFileSync(
		path.join(target, "package.json"),
		JSON.stringify({ name, version: "1.0.0", ...extra }),
	);
}

function project(): string {
	const dir = mkdtempSync(path.join(tmpdir(), "licenses-"));
	dirs.push(dir);
	writeFileSync(
		path.join(dir, "package.json"),
		JSON.stringify({
			name: "p",
			dependencies: { a: "1", missing: "1" },
			devDependencies: { devonly: "1" },
		}),
	);
	manifest(dir, "a", {
		license: "MIT",
		dependencies: { b: "1" },
		optionalDependencies: { opt: "1", absent: "1" },
	});
	manifest(dir, "b", { license: "ISC", dependencies: { a: "1" } });
	manifest(dir, "opt", { license: "Apache-2.0" });
	manifest(dir, "devonly", { license: "GPL-3.0-only" });
	manifest(path.join(dir, "node_modules/a"), "nested", { license: "0BSD" });
	writeFileSync(
		path.join(dir, "node_modules/a/package.json"),
		JSON.stringify({
			name: "a",
			version: "1.0.0",
			license: "MIT",
			dependencies: { b: "1", nested: "1" },
			optionalDependencies: { opt: "1", absent: "1" },
		}),
	);
	return dir;
}

describe("productionClosure on a synthetic node_modules", () => {
	const { packages, missing } = productionClosure(project());
	const names = packages.map((p) => p.name).toSorted();

	it("follows dependencies transitively, including nested node_modules", () => {
		expect(names).toStrictEqual(["a", "b", "nested", "opt"]);
	});

	it("includes installed optional dependencies and ignores absent ones", () => {
		expect(names).toContain("opt");
		expect(names).not.toContain("absent");
		expect(missing).not.toContain("absent");
	});

	it("excludes devDependencies from the production closure", () => {
		expect(names).not.toContain("devonly");
	});

	it("terminates on dependency cycles and lists each package once", () => {
		expect(names.filter((n) => n === "a")).toHaveLength(1);
	});

	it("names required dependencies that are not installed", () => {
		expect(missing).toStrictEqual(["missing"]);
	});

	it("reads each licence", () => {
		expect(Object.fromEntries(packages.map((p) => [p.name, p.license]))).toStrictEqual({
			a: "MIT",
			b: "ISC",
			nested: "0BSD",
			opt: "Apache-2.0",
		});
	});
});

describe("the committed licence policy", () => {
	it("documents itself", () => {
		expect(POLICY._doc).toContain("check:licenses");
	});

	it("allows only permissive or file-level-copyleft licences", () => {
		for (const id of POLICY.allowed) {
			expect(id, id).not.toMatch(/GPL|SSPL|BUSL|NC|Commons-Clause/u);
		}
	});

	it("denies strong copyleft and source-available licences by prefix", () => {
		for (const prefix of ["GPL", "AGPL", "LGPL", "SSPL", "BUSL"]) {
			expect(POLICY.denied, prefix).toContain(prefix);
		}
	});

	it("keeps every allowed id sorted so diffs are reviewable", () => {
		expect(POLICY.allowed).toStrictEqual(POLICY.allowed.toSorted());
	});

	it("explains every reviewed exception", () => {
		for (const review of POLICY.reviewed) {
			expect(review.reason.length, review.package).toBeGreaterThanOrEqual(60);
			expect(satisfies(review.license, ALLOWED), review.package).toBe(false);
		}
	});

	it("exempts only the workspace plugin", () => {
		expect(POLICY.exemptPackages).toStrictEqual(["@local/blog-blocks"]);
		expect(PKG.dependencies["@local/blog-blocks"]).toBe("file:plugins/blog-blocks");
	});
});

describe("production dependencies of this repository", () => {
	const { packages, missing } = productionClosure(fromRoot());

	it("are all installed", () => {
		expect(missing).toStrictEqual([]);
	});

	it("form a real closure (hundreds of packages, including the framework)", () => {
		expect(packages.length).toBeGreaterThan(200);
		const names = new Set(packages.map((p) => p.name));
		for (const name of ["astro", "emdash", "react", "react-dom", "@astryxdesign/core"]) {
			expect(names.has(name), name).toBe(true);
		}
	});

	it("comply with the licence policy", () => {
		expect(evaluate(packages, missing, POLICY)).toStrictEqual([]);
	});

	it("declare a licence (or are the exempt workspace package)", () => {
		const undeclared = packages
			.filter((p) => p.license === "" && !POLICY.exemptPackages.includes(p.name))
			.map((p) => p.name);
		expect(undeclared).toStrictEqual([]);
	});

	it("contain no strong copyleft licence outside the reviewed list", () => {
		const reviewed = POLICY.reviewed.map((r) => r.package);
		const copyleft = packages
			.filter((p) => /GPL|SSPL|BUSL/u.test(p.license) && !satisfies(p.license, ALLOWED))
			.filter((p) => !reviewed.some((r) => nameMatches(r, p.name)))
			.map((p) => `${p.name}: ${p.license}`);
		expect(copyleft).toStrictEqual([]);
	});

	it("the check:licenses command agrees", () => {
		const result = run("bun", [fromRoot("scripts/check-licenses.ts")], { cwd: fromRoot() });
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/check:licenses \d+ production packages, 0 violation\(s\)/u);
	});

	it("`--list` prints one tab-separated line per package", () => {
		const result = run("bun", [fromRoot("scripts/check-licenses.ts"), "--list"], {
			cwd: fromRoot(),
		});
		const lines = result.stdout.trim().split("\n");
		expect(lines).toHaveLength(packages.length);
		for (const line of lines.slice(0, 20)) {
			expect(line).toMatch(/^\S+@\S+\t.+$/u);
		}
	});

	it("fails (exit 1) when the policy is tightened to exclude a licence in use", () => {
		const dir = mkdtempSync(path.join(tmpdir(), "licenses-policy-"));
		dirs.push(dir);
		mkdirSync(path.join(dir, "scripts"));
		writeFileSync(
			path.join(dir, "package.json"),
			JSON.stringify({ name: "p", dependencies: { a: "1" } }),
		);
		manifest(dir, "a", { license: "WTFPL" });
		writeFileSync(
			path.join(dir, "scripts/license-policy.json"),
			JSON.stringify({ allowed: ["MIT"], denied: [], exemptPackages: [], reviewed: [] }),
		);
		const result = run("bun", [fromRoot("scripts/check-licenses.ts")], { cwd: dir });
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[not-allowed] a@1.0.0 is licensed WTFPL");
	});

	it("exits 2 when there is no policy file", () => {
		const dir = mkdtempSync(path.join(tmpdir(), "licenses-nopolicy-"));
		dirs.push(dir);
		writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "p" }));
		const result = run("bun", [fromRoot("scripts/check-licenses.ts")], { cwd: dir });
		expect(result.status).toBe(2);
	});
});
