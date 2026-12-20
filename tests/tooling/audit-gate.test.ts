import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vite-plus/test";

import {
	describeFinding,
	evaluate,
	type Exception,
	type Finding,
	isLevel,
	LEVELS,
	MAX_WAIVER_DAYS,
	parseReport,
	rank,
	validateExceptions,
} from "../../scripts/audit-gate";
import { fromRoot } from "./helpers/paths";
import { cleanEnv, run } from "./helpers/spawn";

const TODAY = new Date("2026-06-15T00:00:00Z");

function advisory(severity: string, ghsa = "GHSA-aaaa-bbbb-cccc", id = 1_000_001) {
	return {
		id,
		url: `https://github.com/advisories/${ghsa}`,
		title: `a ${severity} problem`,
		severity,
		vulnerable_versions: "<1.0.0",
		cwe: ["CWE-79"],
		cvss: { score: 7.5, vectorString: null },
	};
}

function finding(over: Partial<Finding> = {}): Finding {
	return {
		pkg: "left-pad",
		id: "GHSA-aaaa-bbbb-cccc",
		title: "a problem",
		severity: "high",
		url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc",
		...over,
	};
}

function waiver(over: Partial<Exception> = {}): Exception {
	return {
		advisory: "GHSA-aaaa-bbbb-cccc",
		reason: "No fixed release exists yet; only used at build time.",
		expires: "2026-09-01",
		...over,
	};
}

describe("levels", () => {
	it("orders severities from low to critical", () => {
		expect(LEVELS).toStrictEqual(["low", "moderate", "high", "critical"]);
		expect(rank("critical")).toBeGreaterThan(rank("high"));
		expect(rank("high")).toBeGreaterThan(rank("moderate"));
		expect(rank("moderate")).toBeGreaterThan(rank("low"));
	});

	it("recognises valid and invalid level names", () => {
		expect(isLevel("high")).toBe(true);
		expect(isLevel("HIGH")).toBe(false);
		expect(isLevel("severe")).toBe(false);
		expect(isLevel("")).toBe(false);
	});
});

describe("parseReport", () => {
	it("treats empty output as no findings", () => {
		expect(parseReport("")).toStrictEqual([]);
		expect(parseReport("  \n")).toStrictEqual([]);
		expect(parseReport("{}")).toStrictEqual([]);
	});

	it("reads a package with several advisories", () => {
		const report = JSON.stringify({
			qs: [advisory("moderate", "GHSA-1111-2222-3333"), advisory("high", "GHSA-4444-5555-6666")],
		});
		const found = parseReport(report);
		expect(found.map((f) => [f.pkg, f.id, f.severity])).toStrictEqual([
			["qs", "GHSA-1111-2222-3333", "moderate"],
			["qs", "GHSA-4444-5555-6666", "high"],
		]);
	});

	it("reads several packages", () => {
		const report = JSON.stringify({ a: [advisory("low")], b: [advisory("critical")] });
		expect(parseReport(report).map((f) => f.pkg)).toStrictEqual(["a", "b"]);
	});

	it("falls back to the numeric id when the URL has no GHSA", () => {
		const report = JSON.stringify({
			a: [{ ...advisory("high"), url: "https://example.com/x", id: 42 }],
		});
		expect(parseReport(report)[0].id).toBe("42");
	});

	it("normalises severity case", () => {
		const report = JSON.stringify({ a: [advisory("HIGH")] });
		expect(parseReport(report)[0].severity).toBe("high");
	});

	it("rejects an unknown severity instead of silently ignoring it", () => {
		const report = JSON.stringify({ a: [advisory("catastrophic")] });
		expect(() => parseReport(report)).toThrow(/unknown severity "catastrophic" for a/u);
	});

	it("rejects invalid JSON, arrays and non-array package entries", () => {
		expect(() => parseReport("not json")).toThrow(/not valid JSON/u);
		expect(() => parseReport("[]")).toThrow(/object keyed by package name/u);
		expect(() => parseReport('"x"')).toThrow(/object keyed by package name/u);
		expect(() => parseReport('{"a": 1}')).toThrow(/must be an array/u);
	});

	it("keeps the title and URL for the report", () => {
		const [one] = parseReport(JSON.stringify({ a: [advisory("high", "GHSA-zzzz-yyyy-xxxx")] }));
		expect(one.url).toBe("https://github.com/advisories/GHSA-zzzz-yyyy-xxxx");
		expect(describeFinding(one)).toBe("HIGH a GHSA-zzzz-yyyy-xxxx: a high problem");
	});
});

describe("validateExceptions", () => {
	it("accepts an empty list", () => {
		expect(validateExceptions([], TODAY)).toStrictEqual([]);
	});

	it("accepts a complete entry", () => {
		expect(validateExceptions([waiver()], TODAY)).toStrictEqual([]);
	});

	it("requires an array", () => {
		expect(validateExceptions({}, TODAY)).toStrictEqual([
			"the exceptions file must be a JSON array",
		]);
	});

	it("requires an advisory id", () => {
		expect(validateExceptions([waiver({ advisory: "" })], TODAY)).toStrictEqual([
			'exception #1: "advisory" is required',
		]);
	});

	it("requires a real reason, not a shrug", () => {
		const problems = validateExceptions([waiver({ reason: "later" })], TODAY);
		expect(problems).toStrictEqual([
			'exception #1: "reason" must explain the waiver in at least 20 characters',
		]);
	});

	it("requires an expiry date in ISO form", () => {
		expect(validateExceptions([waiver({ expires: "soon" })], TODAY)[0]).toContain("YYYY-MM-DD");
		expect(validateExceptions([waiver({ expires: "2026/09/01" })], TODAY)[0]).toContain(
			"YYYY-MM-DD",
		);
		expect(
			validateExceptions([{ advisory: "x", reason: "a".repeat(30) } as Exception], TODAY)[0],
		).toContain("YYYY-MM-DD");
	});

	it("rejects an impossible calendar date", () => {
		expect(validateExceptions([waiver({ expires: "2026-13-45" })], TODAY)[0]).toContain(
			"not a real date",
		);
	});

	it("caps how far in the future a waiver can run", () => {
		const far = new Date(TODAY.getTime() + (MAX_WAIVER_DAYS + 5) * 86_400_000)
			.toISOString()
			.slice(0, 10);
		const near = new Date(TODAY.getTime() + (MAX_WAIVER_DAYS - 5) * 86_400_000)
			.toISOString()
			.slice(0, 10);
		expect(validateExceptions([waiver({ expires: far })], TODAY)[0]).toContain("days away");
		expect(validateExceptions([waiver({ expires: near })], TODAY)).toStrictEqual([]);
	});

	it("lists every problem of every entry", () => {
		const problems = validateExceptions([waiver({ advisory: "" }), waiver({ reason: "" })], TODAY);
		expect(problems).toHaveLength(2);
		expect(problems[0]).toContain("#1");
		expect(problems[1]).toContain("#2");
	});

	it("still accepts a waiver that has already expired (it just stops working)", () => {
		expect(validateExceptions([waiver({ expires: "2020-01-01" })], TODAY)).toStrictEqual([]);
	});
});

describe("evaluate", () => {
	it("passes when there is nothing to report", () => {
		const verdict = evaluate([], [], "high", TODAY);
		expect(verdict).toStrictEqual({ failures: [], waived: [], expired: [], stale: [], below: [] });
	});

	it("fails on a finding at the threshold", () => {
		expect(evaluate([finding({ severity: "high" })], [], "high", TODAY).failures).toHaveLength(1);
	});

	it("fails on a finding above the threshold", () => {
		expect(evaluate([finding({ severity: "critical" })], [], "high", TODAY).failures).toHaveLength(
			1,
		);
	});

	it("reports but does not fail on a finding below the threshold", () => {
		const verdict = evaluate([finding({ severity: "moderate" })], [], "high", TODAY);
		expect(verdict.failures).toStrictEqual([]);
		expect(verdict.below).toHaveLength(1);
	});

	it.each(LEVELS)("a %s finding fails exactly the thresholds at or below it", (severity) => {
		for (const threshold of LEVELS) {
			const failed = evaluate([finding({ severity })], [], threshold, TODAY).failures.length === 1;
			expect(failed, `${severity} vs ${threshold}`).toBe(rank(severity) >= rank(threshold));
		}
	});

	it("a live waiver turns a failure into a reported waiver", () => {
		const verdict = evaluate([finding()], [waiver()], "high", TODAY);
		expect(verdict.failures).toStrictEqual([]);
		expect(verdict.waived).toHaveLength(1);
		expect(verdict.waived[0].exception.expires).toBe("2026-09-01");
	});

	it("a waiver works through its expiry day and not after", () => {
		const exception = waiver({ expires: "2026-06-15" });
		expect(evaluate([finding()], [exception], "high", TODAY).failures).toStrictEqual([]);
		const tomorrow = new Date("2026-06-16T00:00:00Z");
		const verdict = evaluate([finding()], [exception], "high", tomorrow);
		expect(verdict.failures).toHaveLength(1);
		expect(verdict.expired).toHaveLength(1);
	});

	it("an expired waiver is not also reported as stale", () => {
		const verdict = evaluate([finding()], [waiver({ expires: "2026-01-01" })], "high", TODAY);
		expect(verdict.stale).toStrictEqual([]);
	});

	it("a waiver for another advisory does not apply and is stale", () => {
		const other = waiver({ advisory: "GHSA-0000-0000-0000" });
		const verdict = evaluate([finding()], [other], "high", TODAY);
		expect(verdict.failures).toHaveLength(1);
		expect(verdict.stale).toStrictEqual([other]);
	});

	it("matches advisory ids case-insensitively", () => {
		const verdict = evaluate(
			[finding()],
			[waiver({ advisory: "ghsa-AAAA-bbbb-CCCC" })],
			"high",
			TODAY,
		);
		expect(verdict.failures).toStrictEqual([]);
	});

	it("honours a package restriction", () => {
		const scoped = waiver({ package: "right-pad" });
		expect(evaluate([finding()], [scoped], "high", TODAY).failures).toHaveLength(1);
		expect(
			evaluate([finding({ pkg: "right-pad" })], [scoped], "high", TODAY).failures,
		).toStrictEqual([]);
	});

	it("without a package restriction one waiver covers the advisory in every package", () => {
		const verdict = evaluate(
			[finding({ pkg: "a" }), finding({ pkg: "b" })],
			[waiver()],
			"high",
			TODAY,
		);
		expect(verdict.waived).toHaveLength(2);
	});

	it("a waiver for a below-threshold finding is stale (it is not needed)", () => {
		const verdict = evaluate([finding({ severity: "low" })], [waiver()], "high", TODAY);
		expect(verdict.stale).toHaveLength(1);
	});

	it("prefers a live waiver when an expired one also matches", () => {
		const live = waiver({ expires: "2026-12-01" });
		const dead = waiver({ expires: "2026-01-01" });
		const verdict = evaluate([finding()], [dead, live], "high", TODAY);
		expect(verdict.failures).toStrictEqual([]);
		expect(verdict.stale).toStrictEqual([dead]);
	});

	it("evaluates every finding independently", () => {
		const verdict = evaluate(
			[
				finding({ id: "GHSA-aaaa-bbbb-cccc" }),
				finding({ id: "GHSA-dddd-eeee-ffff", pkg: "x" }),
				finding({ id: "GHSA-gggg-hhhh-iiii", severity: "low" }),
			],
			[waiver()],
			"high",
			TODAY,
		);
		expect(verdict.waived).toHaveLength(1);
		expect(verdict.failures.map((f) => f.pkg)).toStrictEqual(["x"]);
		expect(verdict.below).toHaveLength(1);
	});
});

const dir = mkdtempSync(path.join(tmpdir(), "audit-gate-"));

afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
});

function files(report: unknown, exceptions: unknown = []): { report: string; exceptions: string } {
	const id = Math.random().toString(36).slice(2);
	const reportPath = path.join(dir, `${id}.report.json`);
	const exceptionsPath = path.join(dir, `${id}.exceptions.json`);
	writeFileSync(reportPath, typeof report === "string" ? report : JSON.stringify(report));
	writeFileSync(exceptionsPath, JSON.stringify(exceptions));
	return { report: reportPath, exceptions: exceptionsPath };
}

function gate(
	paths: { report: string; exceptions: string },
	extra: string[] = [],
	env: NodeJS.ProcessEnv = {},
) {
	return run(
		"bun",
		[
			fromRoot("scripts/audit-gate.ts"),
			"--file",
			paths.report,
			"--exceptions",
			paths.exceptions,
			...extra,
		],
		{ cwd: fromRoot(), env: cleanEnv({ AUDIT_TODAY: "2026-06-15", ...env }) },
	);
}

describe("the audit:gate command with a saved report", () => {
	it("exits 0 for a clean report", () => {
		const result = gate(files({}));
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain("0 advisories: 0 failing");
	});

	it("exits 0 when everything is below the default threshold (high)", () => {
		const result = gate(
			files({ a: [advisory("moderate"), advisory("low", "GHSA-1111-1111-1111")] }),
		);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain("2 below high");
	});

	it("exits 1 and names the advisory for a high finding", () => {
		const result = gate(files({ left: [advisory("high")] }));
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("FAIL HIGH left GHSA-aaaa-bbbb-cccc");
	});

	it("exits 1 for critical as well", () => {
		const paths = files({ left: [advisory("critical")] });
		expect(gate(paths).status).toBe(1);
	});

	it("takes the threshold from --level", () => {
		const paths = files({ a: [advisory("moderate")] });
		expect(gate(paths, ["--level", "moderate"]).status).toBe(1);
		expect(gate(paths, ["--level", "critical"]).status).toBe(0);
	});

	it("takes the threshold from AUDIT_LEVEL", () => {
		const paths = files({ a: [advisory("moderate")] });
		expect(gate(paths, [], { AUDIT_LEVEL: "moderate" }).status).toBe(1);
	});

	it("exits 2 for an unknown level", () => {
		const result = gate(files({}), ["--level", "severe"]);
		expect(result.status).toBe(2);
		expect(result.stderr).toContain('unknown level "severe"');
	});

	it("exits 0 and says so when a live waiver covers the finding", () => {
		const result = gate(files({ left: [advisory("high")] }, [waiver()]));
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain("waived  HIGH left GHSA-aaaa-bbbb-cccc");
		expect(result.stdout).toContain("until 2026-09-01");
	});

	it("exits 1 once the waiver has expired and says when", () => {
		const result = gate(files({ left: [advisory("high")] }, [waiver()]), [], {
			AUDIT_TODAY: "2026-09-02",
		});
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("waiver for GHSA-aaaa-bbbb-cccc expired on 2026-09-01");
	});

	it("tells you to remove a stale waiver but still passes", () => {
		const result = gate(files({}, [waiver()]));
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain("stale waiver GHSA-aaaa-bbbb-cccc");
	});

	it("exits 2 for a waiver without a reason", () => {
		const result = gate(files({}, [waiver({ reason: "" })]));
		expect(result.status).toBe(2);
		expect(result.stderr).toContain('"reason" must explain');
	});

	it("exits 2 when the exceptions file is missing", () => {
		const paths = files({});
		const result = gate({ ...paths, exceptions: path.join(dir, "nope.json") });
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("cannot read");
	});

	it("exits 2 for a malformed report instead of passing", () => {
		const result = gate(files("{ nope"));
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("not valid JSON");
	});

	it("exits 2 for a report with an unknown severity", () => {
		const paths = files({ a: [advisory("weird")] });
		expect(gate(paths).status).toBe(2);
	});
});

describe("the committed exceptions file", () => {
	it("is a valid list with no expired or open-ended waivers", () => {
		const list = JSON.parse(
			readFileSync(fromRoot("scripts/audit-exceptions.json"), "utf8"),
		) as Exception[];
		expect(validateExceptions(list, new Date())).toStrictEqual([]);
		const today = new Date().toISOString().slice(0, 10);
		expect(list.filter((e) => e.expires < today)).toStrictEqual([]);
	});
});

const LIVE = process.env.AUDIT_LIVE === "1";
if (!LIVE) {
	console.warn("SKIPPED live `bun audit`: set AUDIT_LIVE=1 (needs registry access).");
}

describe.skipIf(!LIVE)("the audit:gate command against the real lockfile", () => {
	it("runs bun audit, and finds no unwaived high or critical advisory", () => {
		const result = run("bun", [fromRoot("scripts/audit-gate.ts")], {
			cwd: fromRoot(),
			timeout: 150_000,
		});
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
		expect(result.stdout).toMatch(/audit:gate \d+ advisories/u);
	}, 160_000);

	it("fails when the threshold is lowered below what is currently reported", () => {
		const result = run("bun", [fromRoot("scripts/audit-gate.ts"), "--level", "low"], {
			cwd: fromRoot(),
			timeout: 150_000,
		});
		const advisories = Number(/audit:gate (\d+) advisories/u.exec(result.stdout)?.[1] ?? "0");
		expect(result.status).toBe(advisories > 0 ? 1 : 0);
	}, 160_000);
});
