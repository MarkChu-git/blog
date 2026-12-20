import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vite-plus/test";

import { requireBinaryOrSkip } from "./helpers/availability";
import { fromRoot } from "./helpers/paths";
import { hasBinary, run } from "./helpers/spawn";
import { workflow } from "./helpers/workflows";

const GITLEAKS = process.env.GITLEAKS ?? "gitleaks";
const HAVE_GITLEAKS = requireBinaryOrSkip(
	hasBinary(GITLEAKS, ["version"]),
	"gitleaks",
	"not on PATH and GITLEAKS is not set; https://github.com/gitleaks/gitleaks",
);

const CONFIG_TEXT = readFileSync(fromRoot(".gitleaks.toml"), "utf8");
const CONFIG_PATH = fromRoot(".gitleaks.toml");

describe(".gitleaks.toml: structure", () => {
	it("extends the default ruleset instead of replacing it", () => {
		expect(CONFIG_TEXT).toMatch(/\[extend\]\s+useDefault = true/u);
	});

	it("defines no custom rules that could shadow the defaults", () => {
		expect(CONFIG_TEXT).not.toContain("[[rules]]");
	});

	it("allowlists exactly one path, the Semgrep fixtures", () => {
		const entries = CONFIG_TEXT.match(/\[\[allowlists\]\]/gu) ?? [];
		expect(entries).toHaveLength(1);
		expect(CONFIG_TEXT).toContain("^tests/tooling/fixtures/semgrep/");
	});

	it("never allowlists by regex of the secret itself or by commit (that would hide real leaks)", () => {
		expect(CONFIG_TEXT).not.toMatch(/^\s*(?:regexes|commits|stopwords)\s*=/mu);
	});

	it("does not allowlist source, workflow, config or environment files", () => {
		for (const dir of ["src/", "plugins/", ".github/", "scripts/", "seed/", ".env"]) {
			expect(CONFIG_TEXT, dir).not.toContain(`^${dir}`);
		}
	});

	it("explains the allowlist", () => {
		expect(CONFIG_TEXT).toMatch(/description = ".{20,}"/u);
	});

	it("is the config the CI secret scan runs with (the action picks up .gitleaks.toml at the root)", () => {
		const security = workflow("ci.yml").jobs.security;
		const action = (security.steps ?? []).find((s) =>
			s.uses?.startsWith("gitleaks/gitleaks-action@"),
		);
		expect(action).toBeDefined();
		expect(action?.with?.config ?? ".gitleaks.toml").toBe(".gitleaks.toml");
	});
});

const dirs: string[] = [];

afterAll(() => {
	for (const dir of dirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

/** A fake, obviously-not-real GitHub token shaped to trip the default rule, built at run time. */
function fakeToken(): string {
	const body = "Zk3Qm9Xv2Lp7Rt5Wy8Bn4Hc6Jd1Fg0SaE9uX";
	return ["gh", "p_", body].join("");
}

/** Scan a directory the way CI does: from its root, so allowlist paths are repository-relative. */
function scan(dir: string): {
	status: number | null;
	findings: { RuleID: string; File: string }[];
} {
	const report = path.join(dir, "..", `${path.basename(dir)}.report.json`);
	const result = run(
		GITLEAKS,
		[
			"dir",
			".",
			"--config",
			CONFIG_PATH,
			"--no-banner",
			"--redact",
			"--report-format",
			"json",
			"--report-path",
			report,
		],
		{ cwd: dir, timeout: 120_000 },
	);
	let findings: { RuleID: string; File: string }[];
	try {
		findings = JSON.parse(readFileSync(report, "utf8")) as typeof findings;
		rmSync(report, { force: true });
	} catch {
		// No report file means gitleaks found nothing to report.
		findings = [];
	}
	return { status: result.status, findings };
}

function tree(files: Record<string, string>): string {
	const dir = mkdtempSync(path.join(tmpdir(), "gitleaks-"));
	dirs.push(dir);
	for (const [name, content] of Object.entries(files)) {
		const target = path.join(dir, name);
		mkdirSync(path.dirname(target), { recursive: true });
		writeFileSync(target, content);
	}
	return dir;
}

describe.skipIf(!HAVE_GITLEAKS)("gitleaks with the repository configuration", () => {
	it("finds a GitHub token in ordinary source", () => {
		const { status, findings } = scan(
			tree({ "src/config.ts": `export const token = "${fakeToken()}";\n` }),
		);
		expect(status).toBe(1);
		expect(findings.map((f) => f.RuleID)).toContain("github-pat");
	});

	it("finds it in a workflow file and in a dotenv file", () => {
		const { findings } = scan(
			tree({
				".github/workflows/x.yml": `env:\n  TOKEN: ${fakeToken()}\n`,
				".env.production": `GITHUB_TOKEN=${fakeToken()}\n`,
			}),
		);
		expect(findings.map((f) => f.File.replace(/^\.\//u, "")).toSorted()).toStrictEqual([
			".env.production",
			".github/workflows/x.yml",
		]);
	});

	it("finds a private key block", () => {
		const header = ["-----BEGIN", " RSA PRIVATE", " KEY-----"].join("");
		const footer = ["-----END", " RSA PRIVATE", " KEY-----"].join("");
		const body = Array.from(
			{ length: 6 },
			(_, i) => `MIIEowIBAAKCAQEA${String(i).repeat(40)}Zk3Qm9Xv2Lp7Rt5Wy8B`,
		).join("\n");
		const { findings } = scan(tree({ "key.pem": `${header}\n${body}\n${footer}\n` }));
		expect(findings.map((f) => f.RuleID)).toContain("private-key");
	});

	it("passes a tree with no secrets", () => {
		const { status, findings } = scan(
			tree({ "src/a.ts": "export const a = 1;\n", "README.md": "# hi\n" }),
		);
		expect(status).toBe(0);
		expect(findings).toStrictEqual([]);
	});

	it("ignores the same token inside the Semgrep fixture directory (the one allowlist)", () => {
		const { status } = scan(
			tree({ "tests/tooling/fixtures/semgrep/site.ts.fixture": `const t = "${fakeToken()}";\n` }),
		);
		expect(status).toBe(0);
	});

	it("does not extend that allowlist to sibling directories", () => {
		const { status } = scan(
			tree({ "tests/tooling/fixtures/other/site.ts": `const t = "${fakeToken()}";\n` }),
		);
		expect(status).toBe(1);
	});

	it("does not extend it to a look-alike prefix", () => {
		const { status } = scan(
			tree({ "docs/tests/tooling/fixtures/semgrep/x.ts": `const t = "${fakeToken()}";\n` }),
		);
		expect(status).toBe(1);
	});

	it("redacts the secret in its report", () => {
		const dir = tree({ "src/config.ts": `export const token = "${fakeToken()}";\n` });
		const report = path.join(dir, "..", "redact.report.json");
		run(GITLEAKS, [
			"dir",
			dir,
			"--config",
			CONFIG_PATH,
			"--no-banner",
			"--redact",
			"--report-format",
			"json",
			"--report-path",
			report,
		]);
		const text = readFileSync(report, "utf8");
		rmSync(report, { force: true });
		expect(text).not.toContain(fakeToken());
	});

	it("finds no secret in the committed tree of this repository", () => {
		const dir = mkdtempSync(path.join(tmpdir(), "gitleaks-head-"));
		dirs.push(dir);
		const tarFile = path.join(dir, "head.tar");
		const archive = run("git", ["archive", "--format=tar", "-o", tarFile, "HEAD"], {
			cwd: fromRoot(),
		});
		expect(archive.status, archive.stderr).toBe(0);
		const source = path.join(dir, "src");
		mkdirSync(source);
		run("tar", ["-xf", tarFile, "-C", source]);
		const { status, findings } = scan(source);
		expect(findings).toStrictEqual([]);
		expect(status).toBe(0);
	});
});
