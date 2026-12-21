/**
 * Licence gate for production dependencies.
 *
 * Bun scripts/check-licenses.ts check the closure of `dependencies` against
 * scripts/license-policy.json bun scripts/check-licenses.ts --list print every package and licence
 *
 * Packages are read from node_modules (run `bun install` first), following `dependencies` and
 * installed `optionalDependencies` transitively with Node's resolution rules. Exit codes: 0 ok, 1
 * violation, 2 cannot run.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

export interface Policy {
	allowed: string[];
	denied: string[];
	exemptPackages: string[];
	reviewed: { package: string; license: string; reason: string }[];
}

export interface Installed {
	name: string;
	version: string;
	license: string;
	dir: string;
}

export interface LicenseViolation {
	rule:
		| "not-allowed"
		| "denied"
		| "missing-license"
		| "unreviewed"
		| "stale-review"
		| "not-installed";
	message: string;
}

const NOT_AN_ID: ReadonlySet<string> = new Set([")", "AND", "OR"]);

/** Tokens of an SPDX expression: identifiers, AND, OR, WITH and parentheses. */
/** A review names one package, or a family with a trailing `*` (platform builds of one library). */
export function nameMatches(pattern: string, name: string): boolean {
	return pattern.endsWith("*") ? name.startsWith(pattern.slice(0, -1)) : pattern === name;
}

function tokenize(expression: string): string[] {
	return expression.match(/\(|\)|[^\s()]+/gu) ?? [];
}

/**
 * Is `expression` satisfiable using only `allowed` identifiers? `A OR B` needs one side, `A AND B`
 * needs both, `A WITH exception` is judged by `A`. Unknown or malformed expressions are not
 * satisfiable.
 */
export function satisfies(expression: string, allowed: ReadonlySet<string>): boolean {
	const tokens = tokenize(expression);
	let position = 0;

	function parseOr(): boolean {
		let result = parseAnd();
		while (tokens[position] === "OR") {
			position += 1;
			// Always parse the right side (it advances the cursor), then combine.
			if (parseAnd()) {
				result = true;
			}
		}
		return result;
	}

	function parseAnd(): boolean {
		let result = parseAtom();
		while (tokens[position] === "AND") {
			position += 1;
			if (!parseAtom()) {
				result = false;
			}
		}
		return result;
	}

	function parseAtom(): boolean {
		const token = tokens.at(position);
		position += 1;
		if (token === "(") {
			const inner = parseOr();
			if (tokens[position] !== ")") {
				return false;
			}
			position += 1;
			return inner;
		}
		if (token === undefined || NOT_AN_ID.has(token)) {
			return false;
		}
		if (tokens[position] === "WITH") {
			position += 2;
		}
		return allowed.has(token.replace(/\+$/u, ""));
	}

	const result = parseOr();
	return result && position === tokens.length;
}

/** Every SPDX identifier mentioned in an expression. */
export function identifiers(expression: string): string[] {
	const words = new Set(["AND", "OR", "WITH", "(", ")"]);
	return tokenize(expression).filter((token) => !words.has(token));
}

/** Normalise the many shapes of the `license` field into one SPDX-ish string. */
export function licenseOf(manifest: { license?: unknown; licenses?: unknown }): string {
	if (typeof manifest.license === "string") {
		return manifest.license;
	}
	const legacy = manifest.license ?? manifest.licenses;
	if (Array.isArray(legacy)) {
		const names = legacy.map((entry: { type?: string }) => entry.type ?? "").filter(Boolean);
		return names.length > 0 ? `(${names.join(" OR ")})` : "";
	}
	if (typeof legacy === "object" && legacy !== null) {
		return (legacy as { type?: string }).type ?? "";
	}
	return "";
}

function findManifest(name: string, from: string, root: string): string | null {
	let dir = from;
	for (;;) {
		const candidate = path.join(dir, "node_modules", name, "package.json");
		if (existsSync(candidate)) {
			return candidate;
		}
		const parent = path.dirname(dir);
		if (parent === dir || !dir.startsWith(root)) {
			return null;
		}
		dir = parent;
	}
}

/** The installed production closure, plus names that could not be found. */
export function productionClosure(root: string): { packages: Installed[]; missing: string[] } {
	const manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
		dependencies?: Record<string, string>;
	};
	const packages = new Map<string, Installed>();
	const missing: string[] = [];

	function visit(name: string, from: string, optional: boolean): void {
		const found = findManifest(name, from, root);
		if (!found) {
			if (!optional) {
				missing.push(name);
			}
			return;
		}
		const real = realpathSync(found);
		if (packages.has(real)) {
			return;
		}
		const json = JSON.parse(readFileSync(real, "utf8")) as {
			name: string;
			version: string;
			license?: unknown;
			licenses?: unknown;
			dependencies?: Record<string, string>;
			optionalDependencies?: Record<string, string>;
		};
		const dir = path.dirname(real);
		packages.set(real, { name: json.name, version: json.version, license: licenseOf(json), dir });
		for (const dep of Object.keys(json.dependencies ?? {})) {
			visit(dep, dir, false);
		}
		for (const dep of Object.keys(json.optionalDependencies ?? {})) {
			visit(dep, dir, true);
		}
	}

	for (const dep of Object.keys(manifest.dependencies ?? {})) {
		visit(dep, root, false);
	}
	return { packages: [...packages.values()], missing };
}

function isDenied(license: string, denied: string[]): boolean {
	return identifiers(license).some((id) =>
		denied.some((prefix) => id.toUpperCase().startsWith(prefix)),
	);
}

/** Judge packages against the policy. */
export function evaluate(
	packages: Installed[],
	missing: string[],
	policy: Policy,
): LicenseViolation[] {
	const out: LicenseViolation[] = missing.map((name) => ({
		rule: "not-installed",
		message: `${name} is a dependency but is not installed (run bun install)`,
	}));
	const allowed = new Set(policy.allowed);
	const used = new Set<string>();
	for (const pkg of packages) {
		const label = `${pkg.name}@${pkg.version}`;
		if (policy.exemptPackages.includes(pkg.name)) {
			continue;
		}
		if (pkg.license === "") {
			out.push({ rule: "missing-license", message: `${label} declares no licence` });
			continue;
		}
		if (satisfies(pkg.license, allowed)) {
			continue;
		}
		const review = policy.reviewed.find(
			(r) => nameMatches(r.package, pkg.name) && r.license === pkg.license,
		);
		if (review) {
			used.add(`${review.package}|${review.license}`);
			continue;
		}
		out.push(
			isDenied(pkg.license, policy.denied) && !satisfies(pkg.license, allowed)
				? {
						rule: "denied",
						message: `${label} is licensed ${pkg.license}, which the policy denies and no review covers`,
					}
				: {
						rule: "not-allowed",
						message: `${label} is licensed ${pkg.license}, which is not on the allowlist`,
					},
		);
	}
	for (const review of policy.reviewed) {
		if (!used.has(`${review.package}|${review.license}`)) {
			out.push({
				rule: "stale-review",
				message: `review for ${review.package} (${review.license}) matches no installed package, remove it`,
			});
		}
	}
	for (const review of policy.reviewed) {
		if (review.reason.trim().length < 30) {
			out.push({
				rule: "unreviewed",
				message: `review for ${review.package} needs a real reason (30+ characters)`,
			});
		}
	}
	return out;
}

function main(): number {
	const root = process.cwd();
	const policyFile = path.join(root, "scripts/license-policy.json");
	let policy: Policy;
	try {
		policy = JSON.parse(readFileSync(policyFile, "utf8")) as Policy;
	} catch (error) {
		process.stderr.write(
			`check:licenses: cannot read ${policyFile}: ${(error as Error).message}\n`,
		);
		return 2;
	}
	const { packages, missing } = productionClosure(root);
	if (process.argv.includes("--list")) {
		for (const pkg of packages.toSorted((a, b) => a.name.localeCompare(b.name))) {
			process.stdout.write(`${pkg.name}@${pkg.version}\t${pkg.license}\n`);
		}
		return 0;
	}
	const violations = evaluate(packages, missing, policy);
	for (const v of violations) {
		process.stderr.write(`  FAIL [${v.rule}] ${v.message}\n`);
	}
	process.stdout.write(
		`check:licenses ${packages.length} production packages, ${violations.length} violation(s)\n`,
	);
	return violations.length === 0 ? 0 : 1;
}

if (import.meta.main) {
	process.exitCode = main();
}
