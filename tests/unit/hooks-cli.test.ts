import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

const NO_JS = path.resolve(".agents/hooks/check-no-js.ts");
const NO_COAUTHOR = path.resolve(".agents/hooks/check-no-coauthor.ts");

// Built from parts so no tracked file contains a trailer line (see check-no-coauthor --tree).
const trailer = (value: string) => `${["Co-Authored", "By"].join("-")}: ${value}`;

function run(script: string, args: string[], options: { input?: string; cwd?: string } = {}) {
	return spawnSync("bun", [script, ...args], { encoding: "utf8", ...options });
}

let repo = "";

function git(...args: string[]) {
	return execFileSync(
		"git",
		["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args],
		{
			cwd: repo,
			encoding: "utf8",
			env: {
				...process.env,
				GIT_AUTHOR_NAME: "Ada",
				GIT_AUTHOR_EMAIL: "ada@example.com",
				GIT_COMMITTER_NAME: "Ada",
				GIT_COMMITTER_EMAIL: "ada@example.com",
			},
		},
	);
}

function freshRepo(): string {
	repo = mkdtempSync(path.join(tmpdir(), "hooks-cli-"));
	git("init", "-q", "-b", "main");
	return repo;
}

let scratch = "";

beforeAll(() => {
	scratch = mkdtempSync(path.join(tmpdir(), "hooks-scratch-"));
});

afterAll(() => {
	rmSync(scratch, { recursive: true, force: true });
	if (repo) {
		rmSync(repo, { recursive: true, force: true });
	}
});

const jsHook = (payload: unknown) => run(NO_JS, ["--hook"], { input: JSON.stringify(payload) });

const coauthorHook = (payload: unknown) =>
	run(NO_COAUTHOR, ["--hook"], {
		input: typeof payload === "string" ? payload : JSON.stringify(payload),
	});

describe("check-no-js --hook: which tool calls are blocked", () => {
	it.each([
		["a .js file_path", { tool_input: { file_path: "src/a.js" } }],
		["a .jsx path", { tool_input: { path: "src/a.jsx" } }],
		["an uppercase extension", { tool_input: { file_path: "src/A.JS" } }],
		["a nested notebook_path", { a: { b: { notebook_path: "x/y.cjs" } } }],
		["a path inside an array", { edits: [{ file_path: "ok.ts" }, { file_path: "bad.mjs" }] }],
		["an Update File patch header", { tool_input: { command: "*** Update File: lib/x.js\n+1" } }],
		["JSON-encoded tool args", { toolArgs: JSON.stringify({ path: "src/q.js" }) }],
		["a relative path with dots", { tool_input: { file_path: "./../x/y.js" } }],
	])("blocks %s", (_label, payload) => {
		const r = jsHook(payload);
		expect(r.status).toBe(2);
		expect(r.stderr).toContain("Blocked");
	});

	it.each([
		["a .ts file", { tool_input: { file_path: "src/a.ts" } }],
		["a .json file", { tool_input: { file_path: "package.json" } }],
		["a .d.ts file", { tool_input: { file_path: "src/x.d.ts" } }],
		["a directory that merely looks like JS", { tool_input: { file_path: "a.js/b.ts" } }],
		["a file whose name contains js", { tool_input: { file_path: "src/json-js.ts" } }],
		["JS in a nested node_modules", { tool_input: { file_path: "pkg/node_modules/x/i.js" } }],
		["JS in dist output", { tool_input: { file_path: "dist/app.js" } }],
		["JS in .astro output", { tool_input: { file_path: ".astro/chunk.mjs" } }],
		["a Windows node_modules path", { tool_input: { file_path: String.raw`node_modules\x\a.js` } }],
		["a .js import inside file content", { tool_input: { content: "import './a.js'" } }],
		["an empty payload", {}],
		["a bare string payload", "just text"],
	])("allows %s", (_label, payload) => {
		expect(jsHook(payload).status).toBe(0);
	});

	it("names every offending file and emits a deny decision on stdout", () => {
		const r = jsHook({ a: { file_path: "one.js" }, b: { file_path: "two.cjs" } });
		const decision = JSON.parse(r.stdout) as {
			decision: string;
			hookSpecificOutput: { permissionDecision: string };
		};
		expect(decision.decision).toBe("block");
		expect(decision.hookSpecificOutput.permissionDecision).toBe("deny");
		expect(r.stderr).toContain("one.js");
		expect(r.stderr).toContain("two.cjs");
	});

	it("writes nothing to stdout when it allows the call", () => {
		expect(jsHook({ tool_input: { file_path: "a.ts" } }).stdout).toBe("");
	});
});

describe("check-no-js: repository scan", () => {
	it("passes in a repository of TypeScript files", () => {
		freshRepo();
		writeFileSync(path.join(repo, "a.ts"), "export {};\n");
		git("add", "a.ts");
		const r = run(NO_JS, [], { cwd: repo });
		expect(r.status).toBe(0);
		expect(r.stdout).toContain("check:no-js ok (1 tracked files");
	});

	it("fails and lists the tracked JavaScript files", () => {
		freshRepo();
		mkdirSync(path.join(repo, "src"));
		for (const file of ["a.ts", "src/b.js", "src/c.mjs"]) {
			writeFileSync(path.join(repo, file), "");
		}
		git("add", ".");
		const r = run(NO_JS, [], { cwd: repo });
		expect(r.status).toBe(1);
		expect(r.stderr).toContain("src/b.js");
		expect(r.stderr).toContain("src/c.mjs");
		expect(r.stderr).not.toContain("a.ts");
	});

	it("ignores untracked JavaScript", () => {
		freshRepo();
		writeFileSync(path.join(repo, "a.ts"), "");
		writeFileSync(path.join(repo, "scratch.js"), "");
		git("add", "a.ts");
		expect(run(NO_JS, [], { cwd: repo }).status).toBe(0);
	});
});

describe("check-no-coauthor --hook", () => {
	it("blocks a commit command whose message carries a model trailer", () => {
		const r = coauthorHook({
			tool_name: "Bash",
			tool_input: { command: `git commit -m "feat: x\n\n${trailer("Claude")}"` },
		});
		expect(r.status).toBe(2);
		expect(JSON.parse(r.stdout)).toMatchObject({ decision: "block" });
		expect(r.stderr).toContain("Blocked");
	});

	it("blocks a trailer hidden in JSON-encoded tool arguments", () => {
		const r = coauthorHook({ toolArgs: JSON.stringify({ body: `x\n${trailer("GPT-5")}` }) });
		expect(r.status).toBe(2);
	});

	it("blocks a trailer in a deeply nested array", () => {
		expect(coauthorHook({ a: [{ b: [{ c: trailer("Gemini") }] }] }).status).toBe(2);
	});

	it.each([
		["a one-line git commit with a second -m", (t: string) => `git commit -m x -m "${t}"`],
		["--trailer", (t: string) => `git commit -m x --trailer '${t}'`],
		["echo into a message file", (t: string) => `echo '${t}' >> .git/COMMIT_EDITMSG`],
		["an ANSI-C quoted string", (t: string) => `git commit -m $'x\\n\\n${t}'`],
		["a backslash-n escape inside double quotes", (t: string) => `git commit -m "x\\n\\n${t}"`],
	])("blocks a model trailer in %s", (_label, build) => {
		const r = coauthorHook({
			tool_name: "Bash",
			tool_input: { command: build(trailer("Claude <noreply@anthropic.com>")) },
		});
		expect(r.status).toBe(2);
	});

	it("blocks a bare assistant trailer written mid-line", () => {
		const r = coauthorHook({
			tool_input: { command: `git commit -m x -m "${trailer("AI Assistant")}"` },
		});
		expect(r.status).toBe(2);
	});

	it("blocks a Codex patch line that adds a trailer", () => {
		const patch = `*** Begin Patch\n*** Update File: NOTES.md\n@@\n+${trailer("Codex")}\n*** End Patch`;
		expect(coauthorHook({ tool_input: { command: patch } }).status).toBe(2);
	});

	it("allows a Codex patch that only removes a trailer line", () => {
		const patch = `*** Begin Patch\n*** Update File: NOTES.md\n@@\n-${trailer("Codex")}\n*** End Patch`;
		expect(coauthorHook({ tool_input: { command: patch } }).status).toBe(0);
	});

	it("allows an Edit whose old_string removes a trailer, but not one whose new_string adds it", () => {
		const removal = {
			tool_name: "Edit",
			tool_input: { file_path: "NOTES.md", old_string: trailer("Claude"), new_string: "" },
		};
		expect(coauthorHook(removal).status).toBe(0);
		const addition = {
			tool_name: "Edit",
			tool_input: { file_path: "NOTES.md", old_string: "x", new_string: trailer("Claude") },
		};
		expect(coauthorHook(addition).status).toBe(2);
	});

	it("does not flag a person's trailer written on one line", () => {
		const r = coauthorHook({
			tool_input: { command: `git commit -m x -m "${trailer("Ada Lovelace <ada@example.com>")}"` },
		});
		expect(r.status).toBe(0);
	});

	it.each([
		[
			"a person trailer",
			{ tool_input: { command: `git commit -m "x\n\n${trailer("Ada <a@b.co>")}"` } },
		],
		["no trailer", { tool_input: { command: "git status" } }],
		["an empty object", {}],
		["non-JSON input", "not json at all"],
		["an empty body", ""],
	])("allows %s", (_label, payload) => {
		expect(coauthorHook(payload).status).toBe(0);
	});
});

describe("check-no-coauthor --message / --text", () => {
	it("rejects a commit message file with a model trailer", () => {
		const file = path.join(scratch, "bad-msg");
		writeFileSync(file, `feat: x\n\n${trailer("Claude")}\n`);
		const r = run(NO_COAUTHOR, ["--message", file]);
		expect(r.status).toBe(1);
		expect(r.stderr).toContain("not allowed");
	});

	it("accepts a clean commit message file", () => {
		const file = path.join(scratch, "good-msg");
		writeFileSync(file, `feat: x\n\n${trailer("Ada <ada@example.com>")}\n`);
		expect(run(NO_COAUTHOR, ["--message", file]).status).toBe(0);
	});

	it("rejects and accepts text on stdin", () => {
		expect(run(NO_COAUTHOR, ["--text"], { input: trailer("Copilot") }).status).toBe(1);
		expect(run(NO_COAUTHOR, ["--text"], { input: "Fixes #1" }).status).toBe(0);
	});

	it("prints usage and exits 64 for an unknown mode", () => {
		const r = run(NO_COAUTHOR, ["--nope"]);
		expect(r.status).toBe(64);
		expect(r.stderr).toContain("usage");
	});

	it("treats --message without a file as a usage error", () => {
		expect(run(NO_COAUTHOR, ["--message"]).status).toBe(64);
	});
});

describe("check-no-coauthor --range / --tree", () => {
	it("passes a clean history and counts the commits", () => {
		freshRepo();
		writeFileSync(path.join(repo, "a.txt"), "1");
		git("add", ".");
		git("commit", "-q", "-m", "feat: one");
		git("commit", "-q", "--allow-empty", "-m", "fix: two");
		const r = run(NO_COAUTHOR, ["--range", "HEAD"], { cwd: repo });
		expect(r.status).toBe(0);
		expect(r.stdout).toContain("ok (2 commits)");
	});

	it("fails on a commit with a model trailer and names the short hash", () => {
		freshRepo();
		git("commit", "-q", "--allow-empty", "-m", "feat: clean");
		git("commit", "-q", "--allow-empty", "-m", `feat: dirty\n\n${trailer("Claude")}`);
		const bad = git("rev-parse", "HEAD").trim();
		const r = run(NO_COAUTHOR, ["--range", "HEAD"], { cwd: repo });
		expect(r.status).toBe(1);
		expect(r.stderr).toContain(bad.slice(0, 10));
	});

	it("only inspects the requested range", () => {
		freshRepo();
		git("commit", "-q", "--allow-empty", "-m", `feat: old\n\n${trailer("Claude")}`);
		git("commit", "-q", "--allow-empty", "-m", "feat: new");
		expect(run(NO_COAUTHOR, ["--range", "HEAD~1..HEAD"], { cwd: repo }).status).toBe(0);
		expect(run(NO_COAUTHOR, ["--range", "HEAD"], { cwd: repo }).status).toBe(1);
	});

	it("scans tracked files and fails when a trailer hides in a doc", () => {
		freshRepo();
		writeFileSync(path.join(repo, "notes.md"), `# Notes\n\n${trailer("Codex")}\n`);
		git("add", ".");
		const r = run(NO_COAUTHOR, ["--tree"], { cwd: repo });
		expect(r.status).toBe(1);
		expect(r.stderr).toContain("notes.md");
	});

	it("passes a tracked tree without trailers and skips binary extensions", () => {
		freshRepo();
		writeFileSync(path.join(repo, "a.md"), "hello\n");
		writeFileSync(path.join(repo, "logo.png"), trailer("Claude"));
		git("add", ".");
		const r = run(NO_COAUTHOR, ["--tree"], { cwd: repo });
		expect(r.status).toBe(0);
		expect(r.stdout).toContain("ok (2 tracked files)");
	});

	it("ignores untracked files", () => {
		freshRepo();
		writeFileSync(path.join(repo, "a.md"), "hi\n");
		git("add", ".");
		writeFileSync(path.join(repo, "untracked.md"), trailer("Claude"));
		expect(run(NO_COAUTHOR, ["--tree"], { cwd: repo }).status).toBe(0);
	});
});
