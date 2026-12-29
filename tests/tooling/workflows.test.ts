import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { requireBinaryOrSkip } from "./helpers/availability";
import { fromRoot } from "./helpers/paths";
import { hasBinary, run } from "./helpers/spawn";
import { flatSteps, loadWorkflows, needsOf, triggers, workflow } from "./helpers/workflows";

const WORKFLOWS = loadWorkflows();
const FILES = WORKFLOWS.map((wf) => wf.file);
const STEPS = flatSteps(WORKFLOWS);
const JOBS = WORKFLOWS.flatMap((wf) =>
	Object.entries(wf.jobs).map(([id, job]) => ({ file: wf.file, id, job, wf })),
);
const CI = workflow("ci.yml");

/**
 * Debts that exist today. Each entry is a real finding: the test that lists it keeps passing while
 * the debt exists and fails as soon as it is paid, so the entry must then be deleted.
 */
const KNOWN_MISSING_TIMEOUT = new Set(["pr-title.yml#conventional-title", "sbom.yml#sbom"]);

describe("workflow inventory", () => {
	it("ships the expected set of workflows", () => {
		expect(FILES).toStrictEqual([
			"ci.yml",
			"claude-code-review.yml",
			"codeql.yml",
			"pr-title.yml",
			"sbom.yml",
			"scheduled.yml",
		]);
	});

	it.each(FILES)("%s has a name and at least one job", (file) => {
		const wf = workflow(file);
		expect(wf.name).toBeTypeOf("string");
		expect(Object.keys(wf.jobs).length).toBeGreaterThan(0);
	});

	it("keeps workflow names unique so the Actions UI is unambiguous", () => {
		const names = WORKFLOWS.map((wf) => wf.name);
		expect(new Set(names).size).toBe(names.length);
	});

	it("gives every job in a multi-job workflow a human name", () => {
		const unnamed = JOBS.filter(
			({ file, job, wf }) => (Object.keys(wf.jobs).length > 1 || file === "ci.yml") && !job.name,
		).map(({ file, id }) => `${file}#${id}`);
		expect(unnamed).toStrictEqual([]);
	});

	it.each(FILES)("%s only runs on GitHub-hosted Ubuntu runners", (file) => {
		for (const { id, job } of JOBS.filter((j) => j.file === file)) {
			expect(job["runs-on"], `${file}#${id}`).toMatch(/^ubuntu-(?:latest|\d\d\.\d\d)$/u);
		}
	});
});

describe("supply chain: actions are pinned", () => {
	const USES = STEPS.filter((s) => s.step.uses !== undefined);

	it("uses at least a dozen third-party actions (the check is not vacuous)", () => {
		expect(USES.length).toBeGreaterThan(12);
	});

	it.each(USES.map((s) => [`${s.file}#${s.jobId} step ${s.index}: ${s.step.uses}`, s] as const))(
		"%s is pinned to a 40-hex commit SHA",
		(_label, s) => {
			expect(s.step.uses).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/u);
		},
	);

	it("documents the version next to every pinned SHA (so Renovate can bump it)", () => {
		const lines = WORKFLOWS.flatMap((wf) =>
			wf.text.split("\n").map((text, i) => ({ wf, text, line: i + 1 })),
		);
		const usesLines = lines.filter((l) => /^\s*-?\s*uses:/u.test(l.text));
		expect(usesLines).toHaveLength(USES.length);
		for (const l of usesLines) {
			expect(l.text, `${l.wf.file}:${l.line}`).toMatch(
				/@[0-9a-f]{40}\s+#\s*v\d+(?:\.\d+){0,2}\s*$/u,
			);
		}
	});

	it("never references an action by branch or tag", () => {
		for (const s of USES) {
			expect(s.step.uses).not.toMatch(/@(?:main|master|latest|v\d)/u);
		}
	});

	it("never uses a docker:// action or a local action from a PR-controlled path", () => {
		for (const s of USES) {
			expect(s.step.uses?.startsWith("docker://")).toBe(false);
			expect(s.step.uses?.startsWith("./")).toBe(false);
		}
	});

	it("pins each action to the same SHA everywhere it appears", () => {
		const byAction = new Map<string, Set<string>>();
		for (const s of USES) {
			const [action, sha] = (s.step.uses ?? "").split("@");
			byAction.set(action, (byAction.get(action) ?? new Set()).add(sha));
		}
		for (const [action, shas] of byAction) {
			expect(shas.size, `${action} is pinned to several SHAs: ${[...shas].join(", ")}`).toBe(1);
		}
	});

	it("keeps the same version comment on every use of one action", () => {
		const versions = new Map<string, Set<string>>();
		for (const wf of WORKFLOWS) {
			for (const m of wf.text.matchAll(/uses:\s*([\w./-]+)@[0-9a-f]{40}\s+#\s*(\S+)/gu)) {
				versions.set(m[1], (versions.get(m[1]) ?? new Set()).add(m[2]));
			}
		}
		for (const [action, set] of versions) {
			expect(set.size, `${action}: ${[...set].join(", ")}`).toBe(1);
		}
	});

	it("installs dependencies only with a frozen lockfile", () => {
		const installs = STEPS.filter((s) => /\bbun install\b/u.test(s.step.run ?? ""));
		expect(installs.length).toBeGreaterThanOrEqual(5);
		for (const s of installs) {
			expect(s.step.run, `${s.file}#${s.jobId}`).toContain("--frozen-lockfile");
		}
	});

	it("takes the Bun version from package.json, never `latest`", () => {
		const setups = USES.filter((s) => s.step.uses?.startsWith("oven-sh/setup-bun@"));
		expect(setups.length).toBeGreaterThanOrEqual(5);
		for (const s of setups) {
			expect(s.step.with?.["bun-version-file"]).toBe("package.json");
			expect(s.step.with?.["bun-version"]).toBeUndefined();
		}
	});

	it("pins every tool installed from a package registry inside a run step", () => {
		for (const s of STEPS) {
			const text = s.step.run ?? "";
			for (const m of text.matchAll(
				/\b(?:pip install(?: --quiet)?|bunx|npx)\s+(@?[\w./-]+(?:@[\w.]+|==[\w.]+)?)/gu,
			)) {
				const pkg = m[1];
				const local = ["astro", "playwright", "knip", "vp", "wrangler", "cf", "tsc"];
				if (local.includes(pkg) || pkg.startsWith("--")) {
					continue; // resolved from the lockfile
				}
				expect(pkg, `${s.file}#${s.jobId}: ${m[0]}`).toMatch(/(?:@\d[\w.]*|==\d[\w.]*)$/u);
			}
		}
	});

	it("does not pipe or process-substitute a remote script into a shell", () => {
		const offenders = STEPS.filter((s) =>
			/(?:curl|wget)[^\n|]*\|\s*(?:ba)?sh|(?:ba)?sh\s+<\(\s*curl/u.test(s.step.run ?? ""),
		).map((s) => `${s.file}#${s.jobId}`);
		expect(offenders).toStrictEqual([]);
	});

	it("verifies the sha256 of every release archive it downloads with curl", () => {
		const downloads = STEPS.filter((s) =>
			/\bcurl\b[^\n]*releases\/download/u.test(s.step.run ?? ""),
		);
		expect(downloads.length).toBeGreaterThanOrEqual(2);
		for (const s of downloads) {
			expect(s.step.run, `${s.file}#${s.jobId}`).toContain("sha256sum -c");
		}
	});
});

describe("permissions", () => {
	it.each(FILES)("%s declares top-level permissions", (file) => {
		const wf = workflow(file);
		expect(wf.permissions).toBeDefined();
	});

	/**
	 * The one workflow whose whole purpose needs write scopes at the top level: the review action
	 * posts inline comments (pull-requests, issues) and authenticates through OIDC (id-token). It is
	 * off unless the repository variable CLAUDE_REVIEW_ENABLED is "true" and runs no code from the
	 * pull request. Any other scope, or any other workflow, still fails.
	 */
	const TOP_LEVEL_WRITE_EXCEPTIONS: Record<string, string[]> = {
		"claude-code-review.yml": ["id-token", "issues", "pull-requests"],
	};

	it.each(FILES)("%s never grants write-all or unreviewed top-level write scopes", (file) => {
		const wf = workflow(file);
		expect(wf.permissions).not.toBe("write-all");
		const scopes = typeof wf.permissions === "object" ? Object.entries(wf.permissions) : [];
		const writes = scopes.filter(([, level]) => level === "write").map(([scope]) => scope);
		expect(writes.toSorted(), file).toStrictEqual(TOP_LEVEL_WRITE_EXCEPTIONS[file] ?? []);
	});

	it("keeps the Claude review workflow off until it is enabled and away from draft pull requests", () => {
		const review = workflow("claude-code-review.yml").jobs.review;
		expect(review.if).toContain("vars.CLAUDE_REVIEW_ENABLED == 'true'");
		expect(review.if).toContain("github.event.pull_request.draft == false");
		expect(Object.keys(workflow("claude-code-review.yml").on as object)).toStrictEqual([
			"pull_request",
		]);
	});

	it("keeps the default token read-only in ci.yml", () => {
		expect(CI.permissions).toStrictEqual({ contents: "read" });
	});

	it("limits elevated job permissions to the two jobs that need them", () => {
		const elevated = JOBS.filter(
			(j) =>
				typeof j.job.permissions === "object" && Object.values(j.job.permissions).includes("write"),
		).map((j) => `${j.file}#${j.id}`);
		expect(elevated.toSorted()).toStrictEqual(["ci.yml#deploy", "codeql.yml#analyze"]);
	});

	it("gives CodeQL exactly security-events: write on top of read", () => {
		const analyze = WORKFLOWS.find((w) => w.file === "codeql.yml")?.jobs.analyze;
		expect(analyze?.permissions).toStrictEqual({ contents: "read", "security-events": "write" });
	});

	it("lets the PR-title check only read pull requests", () => {
		const wf = workflow("pr-title.yml");
		expect(wf.permissions).toStrictEqual({ "pull-requests": "read" });
	});

	it("lets the deploy job write deployments and nothing else", () => {
		expect(CI.jobs.deploy.permissions).toStrictEqual({ contents: "read", deployments: "write" });
	});
});

describe("triggers", () => {
	it.each(FILES)("%s never uses pull_request_target, workflow_run or issue_comment", (file) => {
		const wf = workflow(file);
		for (const banned of [
			"pull_request_target",
			"workflow_run",
			"issue_comment",
			"pull_request_review_comment",
		]) {
			expect(triggers(wf)).not.toContain(banned);
		}
	});

	it("runs ci.yml on pushes to main, pull requests, once a day and by hand only", () => {
		expect(triggers(CI).toSorted()).toStrictEqual([
			"pull_request",
			"push",
			"schedule",
			"workflow_dispatch",
		]);
		expect((CI.on as { push: { branches: string[] } }).push.branches).toStrictEqual(["main"]);
	});

	it("runs the scheduled checks daily and on demand", () => {
		const wf = workflow("scheduled.yml");
		expect(triggers(wf).toSorted()).toStrictEqual(["schedule", "workflow_dispatch"]);
	});

	it.each(FILES)("%s uses valid five-field cron expressions off the top of the hour", (file) => {
		const wf = workflow(file);
		const schedule = (wf.on as { schedule?: { cron: string }[] }).schedule ?? [];
		for (const { cron } of schedule) {
			const fields = cron.split(" ");
			expect(fields).toHaveLength(5);
			// Minute 0 is where every scheduled job in the world piles up.
			expect(fields[0]).not.toBe("0");
		}
	});

	it("runs CodeQL on pushes to main, pull requests and weekly", () => {
		const wf = workflow("codeql.yml");
		expect(triggers(wf).toSorted()).toStrictEqual(["pull_request", "push", "schedule"]);
	});

	it("re-runs the PR title check when the title is edited", () => {
		const wf = workflow("pr-title.yml");
		const types = (wf.on as { pull_request: { types: string[] } }).pull_request.types;
		expect(types).toStrictEqual(
			expect.arrayContaining(["opened", "edited", "synchronize", "reopened"]),
		);
	});
});

describe("job hygiene", () => {
	it.each(JOBS.map((j) => [`${j.file}#${j.id}`, j] as const))("%s has a sane timeout", (key, j) => {
		const timeout = j.job["timeout-minutes"];
		// FINDING: no timeout means GitHub's 360-minute default. Add timeout-minutes, then delete
		// the entry from KNOWN_MISSING_TIMEOUT.
		const known = KNOWN_MISSING_TIMEOUT.has(key);
		let actual = "ok";
		if (timeout === undefined) {
			actual = "missing";
		} else if (timeout <= 0 || timeout > 30) {
			actual = `out of range (${timeout})`;
		}
		expect(actual).toBe(known ? "missing" : "ok");
	});

	it("keeps the known-missing-timeout list honest (no entry for a job that does not exist)", () => {
		const keys = new Set(JOBS.map((j) => `${j.file}#${j.id}`));
		for (const key of KNOWN_MISSING_TIMEOUT) {
			expect(keys.has(key), key).toBe(true);
		}
	});

	it("sets ci.yml concurrency so superseded runs are cancelled per ref", () => {
		expect(CI.concurrency?.group).toContain("github.ref");
		// Or the daily run would take the place of a push that waits to be deployed.
		expect(CI.concurrency?.group).toContain("github.event_name");
		expect(CI.concurrency?.["cancel-in-progress"]).toBe("${{ github.ref != 'refs/heads/main' }}");
	});

	it("never cancels an in-flight production deploy", () => {
		expect(CI.jobs.deploy.concurrency?.group).toBe("deploy-production");
		expect(CI.jobs.deploy.concurrency?.["cancel-in-progress"]).toBe(false);
	});

	it("turns Astro telemetry off and sets CI=true for the whole of ci.yml", () => {
		expect(CI.env?.ASTRO_TELEMETRY_DISABLED).toBe("1");
		expect(CI.env?.CI).toBe("true");
	});

	it("sets a retention period on every uploaded artifact", () => {
		const uploads = STEPS.filter((s) => s.step.uses?.startsWith("actions/upload-artifact@"));
		expect(uploads.length).toBeGreaterThanOrEqual(2);
		for (const s of uploads) {
			const days = Number(s.step.with?.["retention-days"]);
			expect(days, `${s.file}#${s.jobId}`).toBeGreaterThan(0);
			expect(days).toBeLessThanOrEqual(30);
		}
	});

	it("uploads reports even when a test step failed (build outputs are only needed on success)", () => {
		const reports = STEPS.filter(
			(x) =>
				x.step.uses?.startsWith("actions/upload-artifact@") &&
				/report|failures/u.test(String(x.step.with?.name)),
		);
		expect(reports.length).toBeGreaterThanOrEqual(3);
		for (const s of reports) {
			const jobIf = workflow(s.file).jobs[s.jobId].if ?? "";
			expect(`${s.step.if ?? ""} ${jobIf}`, `${s.file}#${s.jobId}`).toMatch(
				/failure\(\)|always\(\)/u,
			);
		}
	});

	it("stops the preview server even when the tests fail", () => {
		const stops = STEPS.filter((s) => (s.step.run ?? "").includes("astro preview stop"));
		expect(stops.length).toBeGreaterThanOrEqual(2);
		for (const s of stops) {
			expect(s.step.if).toBe("always()");
		}
	});

	it("ratchet: checkouts that keep the token in .git/config may not grow", () => {
		const checkouts = STEPS.filter((s) => s.step.uses?.startsWith("actions/checkout@"));
		const persisting = checkouts.filter((s) => s.step.with?.["persist-credentials"] !== false);
		// Every CI and scheduled checkout sets `persist-credentials: false`; what is left is
		// CodeQL, the SBOM action and the review action, which manage their own git credentials.
		// Lower this number as checkouts are fixed; never raise it.
		expect(persisting.map((s) => s.file).toSorted()).toStrictEqual([
			"claude-code-review.yml",
			"codeql.yml",
			"sbom.yml",
		]);
		expect(checkouts.length).toBeGreaterThanOrEqual(15);
	});
});

/**
 * The sharded Playwright jobs, with the `--project` flags each one runs. The plan job sizes every
 * matrix from the same flags, so a project that is added to a job but not to the plan (or the other
 * way round) fails here instead of silently running too few shards.
 */
const PLAYWRIGHT_JOB_PROJECTS: Record<string, string> = {
	e2e: "--project=desktop --project=mobile",
	aria: "--project=aria",
	resilience: "--project=resilience",
	visual: "--project=visual-desktop --project=visual-phone",
};
const PLAYWRIGHT_JOBS = Object.keys(PLAYWRIGHT_JOB_PROJECTS);

describe("ci.yml: the sharded Playwright jobs", () => {
	const plan = (CI.jobs.plan.steps ?? []).find((s) => s.id === "plan");

	it.each(Object.entries(PLAYWRIGHT_JOB_PROJECTS))(
		"%s: is sized by the plan from the projects it runs",
		(id, projects) => {
			// `plan <group> <tests per shard> <--project flags...>`
			const call = (plan?.run ?? "")
				.split("\n")
				.map((line) => line.trim())
				.find((line) => line.startsWith(`plan ${id} `));
			const words = (call ?? "").split(" ").slice(2);
			expect(Number(words[0]), `${id}: tests per shard`).toBeGreaterThan(0);
			expect(words.slice(1).join(" "), id).toBe(projects);
			const shards = CI.jobs[id].strategy?.matrix?.shard;
			expect(shards, id).toBe(`\${{ fromJSON(needs.plan.outputs.${id}_shards) }}`);
			expect(CI.jobs.plan.outputs?.[`${id}_shards`], id).toBe(
				`\${{ steps.plan.outputs.${id}_shards }}`,
			);
		},
	);

	it.each(Object.entries(PLAYWRIGHT_JOB_PROJECTS))(
		"%s: runs only its own projects",
		(id, projects) => {
			const shard = (CI.jobs[id].steps ?? []).find((s) => s.name === "Run this shard");
			expect(shard?.run, id).toContain(`bunx playwright test ${projects} --shard=`);
		},
	);

	it.each(PLAYWRIGHT_JOBS)(
		"%s: names its blob report and artifacts apart from the others",
		(id) => {
			const steps = CI.jobs[id].steps ?? [];
			const shard = steps.find((s) => s.name === "Run this shard");
			expect(shard?.env?.PLAYWRIGHT_BLOB_OUTPUT_NAME, id).toBe(
				`report-${id}-\${{ matrix.shard }}.zip`,
			);
			const uploaded = steps
				.filter((s) => s.uses?.startsWith("actions/upload-artifact@"))
				.map((s) => String(s.with?.name));
			expect(uploaded, id).toContain(`blob-report-${id}-\${{ matrix.shard }}`);
			expect(uploaded, id).toContain(`failures-${id}-\${{ matrix.shard }}`);
		},
	);

	it("goes through every page once a day and by hand, and through one of every kind for a change", () => {
		expect(CI.env?.EVERY_PAGE).toBe(
			"${{ (github.event_name == 'schedule' || github.event_name == 'workflow_dispatch') && '1' || '' }}",
		);
	});

	it("installs the browser without packages from a mirror, and does not wait for ever", () => {
		for (const id of PLAYWRIGHT_JOBS) {
			const install = CI.jobs[id].steps?.find((s) => s.name === "Install Chromium");
			expect(install?.run, id).toBe("bunx playwright install chromium");
			expect(install?.["timeout-minutes"], id).toBeLessThanOrEqual(5);
		}
	});

	it("merges the reports of every Playwright job", () => {
		expect(needsOf(CI.jobs["e2e-report"]).toSorted()).toStrictEqual(
			["plan", ...PLAYWRIGHT_JOBS].toSorted(),
		);
	});
});

describe("ci.yml: the visual regression job", () => {
	const shard = (CI.jobs.visual.steps ?? []).find((s) => s.name === "Run this shard");

	it("only runs when it is started by hand, as long as there is nothing to compare with", () => {
		expect(CI.jobs.visual.if).toBe("github.event_name == 'workflow_dispatch'");
	});

	it("compares when baselines are committed and records them, passing, when there are none", () => {
		const script = shard?.run ?? "";
		expect(script).toContain("find tests/visual/__screenshots__");
		expect(script).toMatch(/mode=none/u);
		expect(script).toMatch(/mode=all/u);
		expect(script).toContain('--update-snapshots="${mode}"');
	});

	it("says loudly, in the log, that nothing is being compared while it records", () => {
		expect(shard?.run).toMatch(/::warning title=Visual comparison is not enforced::/u);
	});

	it("never records a missing baseline once baselines are committed, so a new test cannot pass by recording itself", () => {
		expect(shard?.run).not.toMatch(/--update-snapshots=missing|mode=missing/u);
	});

	it("still fails the job when a comparison fails", () => {
		expect(shard?.run).toContain("|| status=$?");
		expect(shard?.run).toContain('exit "${status}"');
	});

	it("uploads what it recorded and collects the shards into one visual-baselines artifact", () => {
		const uploads = (CI.jobs.visual.steps ?? [])
			.filter((s) => s.uses?.startsWith("actions/upload-artifact@"))
			.map((s) => String(s.with?.name));
		expect(uploads).toContain("visual-baselines-shard-${{ matrix.shard }}");

		const collect = CI.jobs["visual-merge"];
		expect(needsOf(collect)).toStrictEqual(["visual"]);
		const download = collect.steps?.find((s) => s.uses?.startsWith("actions/download-artifact@"));
		expect(download?.with).toMatchObject({
			pattern: "visual-baselines-shard-*",
			"merge-multiple": true,
			path: "tests/visual/__screenshots__",
		});
		const upload = collect.steps?.find((s) => s.uses?.startsWith("actions/upload-artifact@"));
		expect(upload?.with?.name).toBe("visual-baselines");
	});

	it("writes baselines where the config looks for them", () => {
		const config = readFileSync(fromRoot("playwright.config.ts"), "utf8");
		expect(config).toContain("{testDir}/__screenshots__/{projectName}/{testFileName}/{arg}{ext}");
	});
});

describe("ci.yml: the required-check aggregator", () => {
	const jobIds = Object.keys(CI.jobs);
	const aggregator = CI.jobs["ci-ok"];

	it("has a ci-ok job", () => {
		expect(aggregator).toBeDefined();
		expect(aggregator.name).toBe("CI passed");
	});

	/**
	 * Jobs ci-ok does not list, with the reason each is covered anyway. Everything else, including
	 * every job added later, must be a need.
	 */
	const COVERED_ELSEWHERE: Record<string, string> = {
		deploy: "runs after ci-ok, on main only",
		"e2e-report": "merges the shard reports; the verdict is the shards' own",
		visual: "started by hand, because there are no baselines to compare with",
		"visual-merge": "only repackages the visual shards' recordings; the verdict is theirs",
	};

	it("needs every other job except itself and the ones covered through another need", () => {
		const expected = jobIds.filter((id) => id !== "ci-ok" && !(id in COVERED_ELSEWHERE)).toSorted();
		expect(needsOf(aggregator).toSorted()).toStrictEqual(expected);
	});

	it("only exempts jobs that exist, and waits for plan so a failed plan cannot pass", () => {
		for (const id of Object.keys(COVERED_ELSEWHERE)) {
			expect(jobIds, id).toContain(id);
		}
		expect(needsOf(aggregator)).toContain("plan");
		for (const id of PLAYWRIGHT_JOBS) {
			expect(needsOf(CI.jobs[id]), id).toContain("plan");
			expect(needsOf(aggregator).includes(id), id).toBe(!(id in COVERED_ELSEWHERE));
		}
	});

	it("waits for the tooling tests, the semgrep scan and the workflow lint", () => {
		for (const id of ["tooling", "semgrep", "workflows"]) {
			expect(needsOf(aggregator), id).toContain(id);
		}
	});

	it("does not list a job that does not exist", () => {
		for (const id of needsOf(aggregator)) {
			expect(jobIds).toContain(id);
		}
	});

	it("runs even when a needed job fails (so the failure is reported, not skipped)", () => {
		expect(aggregator.if).toBe("always()");
	});

	it("fails the check on a failed, cancelled or skipped needed job", () => {
		const script = aggregator.steps?.map((s) => s.run ?? "").join("\n") ?? "";
		const env = JSON.stringify(aggregator.steps?.map((s) => s.env ?? {}));
		expect(env).toContain("toJSON(needs)");
		expect(script).toContain("$NEEDS");
		expect(script).toMatch(/failure\|cancelled\|skipped/u);
		expect(script).toMatch(/exit 1/u);
	});

	it("is not itself skippable by a conditional on any needed job", () => {
		for (const id of needsOf(aggregator)) {
			expect(CI.jobs[id].if, `needed job ${id} has an if:`).toBeUndefined();
		}
	});

	it("is not needed by anything except deploy", () => {
		const dependants = jobIds.filter((id) => needsOf(CI.jobs[id]).includes("ci-ok"));
		expect(dependants).toStrictEqual(["deploy"]);
	});

	it("covers every quality gate the repo defines (lint, types, tests, build, e2e, a11y, security, semgrep, commits)", () => {
		const text = CI.jobs.quality.steps?.map((s) => s.run ?? "").join("\n") ?? "";
		for (const script of [
			"check:no-js",
			"check:no-coauthor",
			"lint",
			"knip",
			"typecheck",
			"bun run test",
		]) {
			expect(text, script).toContain(script);
		}
		expect(jobIds).toStrictEqual(
			expect.arrayContaining([
				"build",
				"e2e",
				"lighthouse",
				"security",
				"semgrep",
				"workflows",
				"commit-policy",
			]),
		);
	});
});

describe("ci.yml: the deploy job is guarded", () => {
	const deploy = CI.jobs.deploy;
	const condition = deploy.if ?? "";

	it("only runs on main", () => {
		expect(condition).toContain("github.ref == 'refs/heads/main'");
	});

	it("only runs for pushes, never for pull requests or manual runs", () => {
		expect(condition).toContain("github.event_name == 'push'");
	});

	it("is off until the DEPLOY_ENABLED repository variable is true", () => {
		expect(condition).toContain("vars.DEPLOY_ENABLED == 'true'");
	});

	it("combines the conditions with && (not ||)", () => {
		expect(condition).not.toContain("||");
	});

	it("waits for the whole pipeline through ci-ok", () => {
		expect(needsOf(deploy)).toStrictEqual(["ci-ok"]);
	});

	it("uses the production environment so required reviewers can gate it", () => {
		const env = deploy.environment;
		expect(typeof env === "object" ? env.name : env).toBe("production");
	});

	it("builds and deploys from a frozen lockfile with the pinned Bun", () => {
		const script = (deploy.steps ?? []).map((s) => s.run ?? "").join("\n");
		expect(script).toContain("bun install --frozen-lockfile");
		expect(script).toContain("bun run deploy");
	});

	it("passes the Cloudflare credentials only to the deploy step, as env", () => {
		const withSecrets = (deploy.steps ?? []).filter((s) => JSON.stringify(s).includes("secrets."));
		expect(withSecrets).toHaveLength(1);
		expect(Object.keys(withSecrets[0].env ?? {}).toSorted()).toStrictEqual([
			"CLOUDFLARE_ACCOUNT_ID",
			"CLOUDFLARE_API_TOKEN",
		]);
		expect(withSecrets[0].run).toBe("bun run deploy");
	});

	it("smoke-tests the live site on the key routes", () => {
		const smoke = (deploy.steps ?? []).find((s) => (s.run ?? "").includes("SITE_URL"));
		expect(smoke?.if).toBe("vars.SITE_URL != ''");
		for (const route of ["/", "/posts", "/series", "/rss.xml"]) {
			expect(smoke?.run).toContain(route);
		}
		expect(smoke?.run).toContain("--retry");
	});

	it("no other job can reach the Cloudflare secrets", () => {
		for (const { file, id, job } of JOBS) {
			if (file === "ci.yml" && id === "deploy") {
				continue;
			}
			expect(JSON.stringify(job), `${file}#${id}`).not.toMatch(/secrets\.CLOUDFLARE/u);
		}
	});
});

describe("secrets and script injection", () => {
	const RUNS = STEPS.filter((s) => s.step.run !== undefined);

	it("never interpolates a secret straight into a shell script", () => {
		for (const s of RUNS) {
			expect(s.step.run, `${s.file}#${s.jobId}`).not.toMatch(/\$\{\{\s*secrets\./u);
		}
	});

	it("never echoes, prints or traces secret-bearing environment", () => {
		for (const s of STEPS) {
			const hasSecret = JSON.stringify(s.step.env ?? {}).includes("secrets.");
			if (!hasSecret) {
				continue;
			}
			expect(s.step.run ?? "").not.toMatch(
				/\becho\b|\bprintenv\b|\benv\b\s*(?:\||$)|set\s+-x|bash\s+-x|\bcat\b.*\.env/u,
			);
		}
	});

	it("never uses secrets: inherit or enables step debugging", () => {
		for (const wf of WORKFLOWS) {
			expect(wf.text).not.toMatch(/secrets:\s*inherit/u);
			expect(wf.text).not.toMatch(/ACTIONS_STEP_DEBUG|ACTIONS_RUNNER_DEBUG/u);
		}
	});

	it("does not interpolate attacker-controlled contexts into run scripts", () => {
		const untrusted =
			/\$\{\{[^}]*(?:github\.event\.(?:pull_request|issue|comment|review|head_commit|commits|pages|discussion)|github\.head_ref|github\.event\.workflow_run|inputs\.|github\.event\.inputs)[^}]*\}\}/u;
		for (const s of RUNS) {
			expect(s.step.run, `${s.file}#${s.jobId}`).not.toMatch(untrusted);
		}
	});

	it("passes PR title and body to the commit-policy scan through env, not inline", () => {
		const step = CI.jobs["commit-policy"].steps?.find(
			(s) => s.name === "Pull request title and description",
		);
		expect(step?.env?.PR_TITLE).toBe("${{ github.event.pull_request.title }}");
		expect(step?.env?.PR_BODY).toBe("${{ github.event.pull_request.body }}");
		expect(step?.run).not.toContain("github.event");
	});

	it("scans the entire history on pushes to main and only the PR range on pull requests", () => {
		const steps = CI.jobs["commit-policy"].steps ?? [];
		const checkout = steps.find((s) => s.uses?.startsWith("actions/checkout@"));
		expect(checkout?.with?.["fetch-depth"]).toBe(0);
		const range = steps.find((s) => s.name === "Pull request commits");
		expect(range?.run).toBe('bun .agents/hooks/check-no-coauthor.ts --range "$BASE..$HEAD"');
		const history = steps.find((s) => s.name === "Entire history");
		expect(history?.if).toBe("github.event_name != 'pull_request'");
		expect(history?.run).toBe("bun .agents/hooks/check-no-coauthor.ts --range HEAD");
	});

	it("gives the secret scanner the full history", () => {
		const security = CI.jobs.security.steps ?? [];
		const checkout = security.find((s) => s.uses?.startsWith("actions/checkout@"));
		expect(checkout?.with?.["fetch-depth"]).toBe(0);
		expect(security.some((s) => s.uses?.startsWith("gitleaks/gitleaks-action@"))).toBe(true);
	});

	it("fails the security job on high advisories but still reports all of them", () => {
		const steps = CI.jobs.security.steps ?? [];
		expect(steps.some((s) => s.run === "bun run audit:gate")).toBe(true);
		const report = steps.find((s) => s.run === "bun audit || true");
		expect(report?.if).toBe("always()");
	});
});

describe("ci.yml: jobs wire the repo's scripts", () => {
	const pkg = JSON.parse(readFileSync(fromRoot("package.json"), "utf8")) as {
		scripts: Record<string, string>;
	};

	it("only calls `bun run <script>` for scripts that exist in package.json", () => {
		for (const s of STEPS) {
			for (const m of (s.step.run ?? "").matchAll(/\bbun run ([\w:-]+)/gu)) {
				expect(Object.keys(pkg.scripts), `${s.file}#${s.jobId}: bun run ${m[1]}`).toContain(m[1]);
			}
		}
	});

	it("builds and gates the bundle once, in the build job, then hands the site to the browser jobs", () => {
		const steps = CI.jobs.build.steps ?? [];
		const runs = steps.map((s) => s.run ?? "");
		const build = runs.indexOf("bun run build:demo");
		const bundle = runs.indexOf("bun run check:bundle");
		const upload = steps.findIndex((s) => s.uses?.startsWith("actions/upload-artifact@"));
		expect(build).toBeGreaterThanOrEqual(0);
		expect(bundle).toBeGreaterThan(build);
		expect(upload).toBeGreaterThan(build);
		for (const id of [...PLAYWRIGHT_JOBS, "lighthouse"]) {
			expect(needsOf(CI.jobs[id]), id).toContain("build");
			const browser = CI.jobs[id].steps ?? [];
			const download = browser.findIndex((s) => s.uses?.startsWith("actions/download-artifact@"));
			const preview = browser.findIndex((s) => (s.run ?? "").includes("preview-demo.sh"));
			expect(download, id).toBeGreaterThanOrEqual(0);
			expect(preview, id).toBeGreaterThan(download);
		}
	});

	it("runs the tooling suite with the scanners required, not skippable", () => {
		const tooling = CI.jobs.tooling;
		expect(tooling.env?.TOOLING_REQUIRE_BINARIES).toBe("1");
		const runs = (tooling.steps ?? []).map((s) => s.run ?? "");
		expect(runs).toContain("bunx vp test run --project tooling");
		expect(runs.some((r) => r.includes("semgrep==1.190.0"))).toBe(true);
		expect(runs.some((r) => r.includes("gitleaks") && r.includes("sha256sum -c"))).toBe(true);
		expect(runs.some((r) => r.includes("actionlint") && r.includes("sha256sum -c"))).toBe(true);
	});

	it("gates the production build against the bundle budgets", () => {
		const runs = (CI.jobs.build.steps ?? []).map((s) => s.run ?? "");
		expect(runs).toContain("bun run check:bundle");
	});

	it("gates dependencies with the waiver-aware audit and the licence policy", () => {
		const runs = (CI.jobs.security.steps ?? []).map((s) => s.run ?? "");
		expect(runs).toContain("bun run audit:gate");
		expect(runs).toContain("bun run check:licenses");
	});

	it("waits for the preview server instead of sleeping a fixed time", () => {
		for (const id of [...PLAYWRIGHT_JOBS, "lighthouse"]) {
			const runs = (CI.jobs[id].steps ?? []).map((s) => s.run);
			expect(runs, id).toContain("./scripts/preview-demo.sh");
		}
		const start = readFileSync(fromRoot("scripts/preview-demo.sh"), "utf8");
		expect(start).toContain("curl -fsS");
		expect(start).toContain("seq 1 60");
		expect(start).toContain('echo "::error::');
	});

	it("checks the generated theme is committed", () => {
		const step = CI.jobs.build.steps?.find((s) => s.name === "Generated theme is up to date");
		expect(step?.run).toContain("git diff --exit-code");
		for (const file of ["cat.css", "cat.d.ts", "cat.css.d.ts"]) {
			expect(step?.run, file).toContain(file);
		}
	});

	it("keeps the Lighthouse CLI pinned", () => {
		const step = CI.jobs.lighthouse.steps?.find((s) => (s.run ?? "").includes("@lhci/cli"));
		expect(step?.run).toMatch(/@lhci\/cli@\d+\.\d+\.\d+ autorun/u);
	});

	it("points the production smoke tests at routes that exist", () => {
		const pages = new Map([
			["/", "src/pages/index.astro"],
			["/posts", "src/pages/posts/index.astro"],
			["/series", "src/pages/series/index.astro"],
			["/rss.xml", "src/pages/rss.xml.ts"],
			["/search", "src/pages/search.astro"],
		]);
		for (const [route, page] of pages) {
			expect(existsSync(fromRoot(page)), route).toBe(true);
		}
		const scheduled = workflow("scheduled.yml");
		const text = JSON.stringify(scheduled.jobs.production.steps);
		for (const route of pages.keys()) {
			expect(text, route).toContain(route);
		}
	});
});

describe("other workflows", () => {
	it("scans TypeScript with CodeQL's security-extended suite", () => {
		const steps = WORKFLOWS.find((w) => w.file === "codeql.yml")?.jobs.analyze.steps ?? [];
		const init = steps.find((s) => s.uses?.includes("codeql-action/init"));
		expect(init?.with?.languages).toBe("javascript-typescript");
		expect(init?.with?.queries).toBe("security-extended");
	});

	it("uses the same CodeQL SHA for init and analyze", () => {
		const steps = WORKFLOWS.find((w) => w.file === "codeql.yml")?.jobs.analyze.steps ?? [];
		const shas = steps
			.filter((s) => s.uses?.includes("codeql-action/"))
			.map((s) => s.uses?.split("@")[1]);
		expect(new Set(shas).size).toBe(1);
	});

	it("generates an SPDX SBOM on main only", () => {
		const wf = workflow("sbom.yml");
		expect((wf.on as { push: { branches: string[] } }).push.branches).toStrictEqual(["main"]);
		const step = wf.jobs.sbom.steps?.find((s) => s.uses?.startsWith("anchore/sbom-action@"));
		expect(step?.with?.format).toBe("spdx-json");
	});

	it("checks for new advisories and new Semgrep rules every day, even when nothing changed", () => {
		const wf = workflow("scheduled.yml");
		expect(Object.keys(wf.jobs).toSorted()).toStrictEqual([
			"advisories",
			"mutation",
			"production",
			"renovate",
			"semgrep",
		]);
		const runs = (wf.jobs.advisories.steps ?? []).map((s) => s.run);
		expect(runs).toContain("bun run audit:gate");
		expect(runs).toContain("bun run check:licenses");
	});

	it("runs the slow or networked checks on a schedule, with their opt-in switches set", () => {
		const wf = workflow("scheduled.yml");
		const mutation = wf.jobs.mutation.steps ?? [];
		expect(mutation.some((s) => s.run === "bun run test:mutation")).toBe(true);
		expect(mutation.some((s) => s.env?.MUTATION === "1")).toBe(true);
		const renovate = wf.jobs.renovate.steps ?? [];
		expect(renovate.some((s) => s.run === "bun run check:renovate")).toBe(true);
		expect(renovate.some((s) => s.env?.RENOVATE_VALIDATE === "1")).toBe(true);
	});

	it("only probes production when SITE_URL is configured", () => {
		const wf = workflow("scheduled.yml");
		expect(wf.jobs.production.if).toBe("vars.SITE_URL != ''");
	});

	it("pins the Semgrep version identically in CI and the scheduled run", () => {
		const pins = WORKFLOWS.flatMap((wf) =>
			[...wf.text.matchAll(/semgrep==([\d.]+)/gu)].map((m) => m[1]),
		);
		// ci.yml `semgrep`, ci.yml `tooling` and scheduled.yml `semgrep`.
		expect(pins).toHaveLength(3);
		expect(new Set(pins).size).toBe(1);
	});

	it("enforces conventional commit titles through the pinned semantic-PR action", () => {
		const wf = workflow("pr-title.yml");
		const step = wf.jobs["conventional-title"].steps?.[0];
		expect(step?.uses).toMatch(/^amannn\/action-semantic-pull-request@[0-9a-f]{40}$/u);
		expect(step?.env?.GITHUB_TOKEN).toBe("${{ secrets.GITHUB_TOKEN }}");
	});
});

const ACTIONLINT = process.env.ACTIONLINT ?? "actionlint";
const HAVE_ACTIONLINT = requireBinaryOrSkip(
	hasBinary(ACTIONLINT, ["-version"]),
	"actionlint",
	"not on PATH and ACTIONLINT is not set; https://github.com/rhysd/actionlint",
);

interface LintFinding {
	message: string;
	filepath: string;
	line: number;
	kind: string;
}

function lintFindings(...args: string[]): LintFinding[] {
	const result = run(ACTIONLINT, ["-no-color", "-format", "{{json .}}", ...args], {
		cwd: fromRoot(),
	});
	return JSON.parse(result.stdout.trim() === "" ? "[]" : result.stdout) as LintFinding[];
}

/**
 * Shell lint debts that exist today (actionlint runs shellcheck on every `run:` block). There are
 * none: the loops read their index as `_` and the greps read a here-string. A new finding fails the
 * CI `workflows` job on a runner that has shellcheck installed, which GitHub's ubuntu images do, so
 * it fails here as well. Never add an entry; fix the script.
 */
const KNOWN_SHELLCHECK: Record<string, number> = {};

describe.skipIf(!HAVE_ACTIONLINT)("actionlint", () => {
	it.each(FILES)("%s passes actionlint (workflow syntax, expressions, action inputs)", (file) => {
		const result = run(ACTIONLINT, ["-no-color", "-shellcheck=", `.github/workflows/${file}`], {
			cwd: fromRoot(),
		});
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});

	it("passes actionlint on all workflows together (cross-file checks)", () => {
		const result = run(ACTIONLINT, ["-no-color", "-shellcheck="], { cwd: fromRoot() });
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});

	it("reports nothing but shellcheck findings when shell linting is on", () => {
		const others = lintFindings().filter((f) => f.kind !== "shellcheck");
		expect(others).toStrictEqual([]);
	});
});

const HAVE_SHELLCHECK =
	HAVE_ACTIONLINT &&
	requireBinaryOrSkip(hasBinary("shellcheck"), "shellcheck", "apt-get install shellcheck");

describe.skipIf(!HAVE_SHELLCHECK)("shellcheck inside workflow run blocks", () => {
	it("has no findings beyond the known list, which is empty (new ones fail, fixed ones must be removed)", () => {
		const tally: Record<string, number> = {};
		for (const finding of lintFindings().filter((f) => f.kind === "shellcheck")) {
			const code = /SC\d+/u.exec(finding.message)?.[0] ?? "SC????";
			const key = `${path.basename(finding.filepath)} ${code}`;
			tally[key] = (tally[key] ?? 0) + 1;
		}
		expect(tally).toStrictEqual(KNOWN_SHELLCHECK);
	});
});
