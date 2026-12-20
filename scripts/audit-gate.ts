/**
 * Dependency vulnerability gate: a thin, testable layer over `bun audit --json`.
 *
 * Bun scripts/audit-gate.ts fail on high or critical (default) AUDIT_LEVEL=moderate bun
 * scripts/audit-gate.ts stricter threshold bun scripts/audit-gate.ts --file report.json judge a
 * saved report instead of running bun audit
 *
 * Why not `bun audit --audit-level=high` alone: an advisory with no fix yet would block every PR
 * forever. Here a finding can be waived in scripts/audit-exceptions.json, but only with a written
 * reason and an expiry date. An expired waiver fails the gate again; a waiver that matches nothing
 * is reported as stale so the list shrinks.
 *
 * Exit codes: 0 ok, 1 findings at or above the threshold, 2 the audit could not run or the
 * exceptions file is invalid.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

export const LEVELS = ["low", "moderate", "high", "critical"] as const;
export type Level = (typeof LEVELS)[number];

export interface Finding {
	pkg: string;
	/** GHSA id when the advisory URL carries one, else the numeric id. */
	id: string;
	title: string;
	severity: Level;
	url: string;
}

export interface Exception {
	/** GHSA or numeric advisory id. */
	advisory: string;
	/** Optional: restrict the waiver to one package. */
	package?: string;
	reason: string;
	/** ISO date (YYYY-MM-DD), inclusive: the waiver works through that day. */
	expires: string;
}

export interface Verdict {
	/** At or above the threshold, not waived. */
	failures: Finding[];
	/** At or above the threshold, covered by a live waiver. */
	waived: { finding: Finding; exception: Exception }[];
	/** Waivers past their expiry that would have covered a finding (these findings are in failures). */
	expired: { finding: Finding; exception: Exception }[];
	/** Waivers that cover nothing any more. */
	stale: Exception[];
	/** Below the threshold: reported, never failing. */
	below: Finding[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/u;
/** Longest allowed waiver, in days from today, so "temporary" cannot mean "forever". */
export const MAX_WAIVER_DAYS = 180;

export function isLevel(value: string): value is Level {
	return (LEVELS as readonly string[]).includes(value);
}

export function rank(level: Level): number {
	return LEVELS.indexOf(level);
}

interface RawAdvisory {
	id?: number | string;
	url?: string;
	title?: string;
	severity?: string;
}

/** Parse `bun audit --json` output: `{ "<package>": [advisory, ...] }`. */
export function parseReport(text: string): Finding[] {
	const trimmed = text.trim();
	if (trimmed === "") {
		return [];
	}
	let data: unknown;
	try {
		data = JSON.parse(trimmed);
	} catch {
		throw new Error("the audit report is not valid JSON");
	}
	if (typeof data !== "object" || data === null || Array.isArray(data)) {
		throw new Error("the audit report must be an object keyed by package name");
	}
	const findings: Finding[] = [];
	for (const [pkg, advisories] of Object.entries(data)) {
		if (!Array.isArray(advisories)) {
			throw new TypeError(`advisories for ${pkg} must be an array`);
		}
		for (const advisory of advisories as RawAdvisory[]) {
			const severity = (advisory.severity ?? "").toLowerCase();
			if (!isLevel(severity)) {
				throw new Error(`unknown severity "${severity}" for ${pkg}`);
			}
			const url = advisory.url ?? "";
			const ghsa = /GHSA(?:-[\da-z]{4}){3}/iu.exec(url)?.[0] ?? "";
			findings.push({
				pkg,
				id: ghsa === "" ? String(advisory.id ?? "unknown") : ghsa,
				title: advisory.title ?? "",
				severity,
				url,
			});
		}
	}
	return findings;
}

/** Validate the exceptions file; every problem is listed. */
export function validateExceptions(value: unknown, today: Date): string[] {
	if (!Array.isArray(value)) {
		return ["the exceptions file must be a JSON array"];
	}
	const problems: string[] = [];
	for (const [index, entry] of (value as Partial<Exception>[]).entries()) {
		const where = `exception #${index + 1}`;
		if (typeof entry.advisory !== "string" || entry.advisory === "") {
			problems.push(`${where}: "advisory" is required`);
		}
		if (typeof entry.reason !== "string" || entry.reason.trim().length < 20) {
			problems.push(`${where}: "reason" must explain the waiver in at least 20 characters`);
		}
		if (typeof entry.expires !== "string" || !DATE.test(entry.expires)) {
			problems.push(`${where}: "expires" must be a YYYY-MM-DD date`);
		} else {
			const days = (Date.parse(`${entry.expires}T00:00:00Z`) - today.getTime()) / 86_400_000;
			if (Number.isNaN(days)) {
				problems.push(`${where}: "expires" is not a real date`);
			} else if (days > MAX_WAIVER_DAYS) {
				problems.push(`${where}: "expires" is more than ${MAX_WAIVER_DAYS} days away`);
			}
		}
	}
	return problems;
}

function covers(exception: Exception, finding: Finding): boolean {
	return (
		exception.advisory.toLowerCase() === finding.id.toLowerCase() &&
		(exception.package === undefined || exception.package === finding.pkg)
	);
}

function isoDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

/** Decide which findings fail the gate. */
export function evaluate(
	findings: Finding[],
	exceptions: Exception[],
	threshold: Level,
	today: Date,
): Verdict {
	const verdict: Verdict = { failures: [], waived: [], expired: [], stale: [], below: [] };
	const used = new Set<Exception>();
	const todayIso = isoDay(today);
	for (const finding of findings) {
		if (rank(finding.severity) < rank(threshold)) {
			verdict.below.push(finding);
			continue;
		}
		const matching = exceptions.filter((e) => covers(e, finding));
		const live = matching.find((e) => e.expires >= todayIso);
		if (live) {
			used.add(live);
			verdict.waived.push({ finding, exception: live });
			continue;
		}
		for (const exception of matching) {
			used.add(exception);
			verdict.expired.push({ finding, exception });
		}
		verdict.failures.push(finding);
	}
	verdict.stale = exceptions.filter((e) => !used.has(e));
	return verdict;
}

export function describeFinding(finding: Finding): string {
	return `${finding.severity.toUpperCase()} ${finding.pkg} ${finding.id}: ${finding.title}`;
}

function readExceptions(file: string): unknown {
	return JSON.parse(readFileSync(file, "utf8"));
}

function runBunAudit(root: string): string | null {
	const result = spawnSync("bun", ["audit", "--json"], {
		cwd: root,
		encoding: "utf8",
		timeout: 120_000,
		maxBuffer: 64 * 1024 * 1024,
	});
	if (result.error || result.stdout.trim() === "") {
		// bun prints an empty object (or nothing) when there is nothing to report; a missing
		// binary or network failure is an error.
		return result.error || result.status !== 0 ? null : "{}";
	}
	return result.stdout;
}

function argValue(args: string[], flag: string): string | undefined {
	const index = args.indexOf(flag);
	return index === -1 ? undefined : args[index + 1];
}

function log(line: string): void {
	process.stdout.write(`${line}\n`);
}

function fail(line: string): void {
	process.stderr.write(`${line}\n`);
}

function main(): number {
	const args = process.argv.slice(2);
	const root = process.cwd();
	const level = (argValue(args, "--level") ?? process.env.AUDIT_LEVEL ?? "high").toLowerCase();
	if (!isLevel(level)) {
		fail(`audit:gate: unknown level "${level}" (use ${LEVELS.join(", ")})`);
		return 2;
	}
	const today = process.env.AUDIT_TODAY
		? new Date(`${process.env.AUDIT_TODAY}T00:00:00Z`)
		: new Date();
	const exceptionsFile =
		argValue(args, "--exceptions") ?? path.join(root, "scripts/audit-exceptions.json");
	let exceptions: unknown;
	try {
		exceptions = readExceptions(exceptionsFile);
	} catch (error) {
		fail(`audit:gate: cannot read ${exceptionsFile}: ${(error as Error).message}`);
		return 2;
	}
	const problems = validateExceptions(exceptions, today);
	if (problems.length > 0) {
		for (const problem of problems) {
			fail(`audit:gate: ${problem}`);
		}
		return 2;
	}

	const file = argValue(args, "--file");
	const raw = file ? readFileSync(file, "utf8") : runBunAudit(root);
	if (raw === null) {
		fail("audit:gate: `bun audit` could not run (is the registry reachable?)");
		return 2;
	}
	let findings: Finding[];
	try {
		findings = parseReport(raw);
	} catch (error) {
		fail(`audit:gate: ${(error as Error).message}`);
		return 2;
	}

	const verdict = evaluate(findings, exceptions as Exception[], level, today);
	log(
		`audit:gate ${findings.length} advisories: ${verdict.failures.length} failing, ${verdict.waived.length} waived, ${verdict.below.length} below ${level}`,
	);
	for (const { finding, exception } of verdict.waived) {
		log(`  waived  ${describeFinding(finding)} (until ${exception.expires}: ${exception.reason})`);
	}
	for (const exception of verdict.stale) {
		log(`  stale waiver ${exception.advisory}: it matches no advisory any more, remove it`);
	}
	for (const { finding, exception } of verdict.expired) {
		fail(`  waiver for ${finding.id} expired on ${exception.expires}`);
	}
	for (const finding of verdict.failures) {
		fail(`  FAIL ${describeFinding(finding)} ${finding.url}`);
	}
	return verdict.failures.length === 0 ? 0 : 1;
}

if (import.meta.main) {
	process.exitCode = main();
}
