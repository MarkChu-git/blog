import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { expectAllowed, expectDenied, NO_COAUTHOR, runHook } from "./helpers/hooks";
import { fromRoot } from "./helpers/paths";
import { claude, codex, copilot, cursor, gemini, patch, type Payload } from "./helpers/payloads";
import { run } from "./helpers/spawn";
import { SUBJECT, TRAILER_KEY, trailer } from "./helpers/trailers";

const AI = trailer("Claude <noreply@anthropic.com>");
const HUMAN = trailer("Ada Lovelace <ada@example.com>");
const BODY = `${SUBJECT}\n\nWhy.\n\n`;

/** `git commit -m "$(cat <<'EOF' ... EOF)"`, the shape agents usually produce. */
const heredoc = (footer: string) => `git commit -m "$(cat <<'EOF'\n${BODY}${footer}\nEOF\n)"`;

const COMMIT_COMMANDS: [string, string][] = [
	["heredoc commit", heredoc(AI)],
	["commit -m with real newlines", `git commit -m "${BODY}${AI}"`],
	["commit -m with a second -m paragraph", `git commit -m "${SUBJECT}" -m "${AI}"`],
	["commit with --trailer", `git commit -m "${SUBJECT}" --trailer "${AI}"`],
	["commit with --trailer and single quotes", `git commit -m x --trailer '${AI}'`],
	["amend with -m", `git commit --amend -m "${SUBJECT}\n\n${AI}"`],
	["echo into a message file", `echo '${AI}' >> .git/COMMIT_EDITMSG`],
	["printf into a message file", `printf '%s\\n' "${AI}" > msg.txt`],
	["ANSI-C quoted escapes", `git commit -m $'${SUBJECT}\\n\\n${AI}'`],
	[String.raw`literal \n escapes inside quotes`, `git commit -m "${SUBJECT}\\n\\n${AI}"`],
	["gh pr create body", `gh pr create --title "x" --body "Summary\n\n${AI}"`],
	["gh pr create body on one line", `gh pr create --title x --body "Summary ${AI}"`],
	["git merge -m", `git merge --no-ff -m "Merge x\n\n${AI}" feature`],
	["git tag -m", `git tag -a v1 -m "release\n\n${AI}"`],
	["lower-case keyword", `git commit -m "x" -m "${trailer("Claude", TRAILER_KEY.toLowerCase())}"`],
	["upper-case keyword", `git commit -m "x" -m "${trailer("Claude", TRAILER_KEY.toUpperCase())}"`],
	["a vendor e-mail only", `git commit -m "x" -m "${trailer("Bot <noreply@anthropic.com>")}"`],
	["GPT in a one-line commit", `git commit -m "x" -m "${trailer("GPT-5 <bot@openai.com>")}"`],
	["Gemini in a one-line commit", `git commit -m "x" -m "${trailer("Gemini")}"`],
	["Copilot in a one-line commit", `git commit -m "x" -m "${trailer("Copilot")}"`],
];

describe("check-no-coauthor --hook: shell commands (every agent's shell tool)", () => {
	it.each(COMMIT_COMMANDS)("claude Bash: %s", (_label, command) => {
		expectDenied(
			runHook(NO_COAUTHOR, claude.bash(command)),
			"Co-author trailers naming an AI model",
		);
	});

	it.each(COMMIT_COMMANDS.slice(0, 6))("codex shell (argv array): %s", (_label, command) => {
		expectDenied(runHook(NO_COAUTHOR, codex.shell(["bash", "-lc", command])));
	});

	it.each(COMMIT_COMMANDS.slice(0, 6))("gemini run_shell_command: %s", (_label, command) => {
		expectDenied(runHook(NO_COAUTHOR, gemini.shell(command)));
	});

	it.each(COMMIT_COMMANDS.slice(0, 6))(
		"copilot bash (JSON-encoded toolArgs): %s",
		(_label, command) => {
			expectDenied(runHook(NO_COAUTHOR, copilot.bash(command)));
		},
	);

	it.each(COMMIT_COMMANDS.slice(0, 6))("cursor beforeShellExecution: %s", (_label, command) => {
		expectDenied(runHook(NO_COAUTHOR, cursor.shell(command)));
	});

	it("reports the offending line in the deny reason", () => {
		const result = runHook(NO_COAUTHOR, claude.bash(heredoc(AI)));
		const decision = expectDenied(result);
		expect(decision.reason).toContain("Claude");
	});
});

const CLEAN_COMMANDS: [string, string][] = [
	["a heredoc commit with no trailer", heredoc("")],
	["a heredoc commit with a person", heredoc(HUMAN)],
	["commit -m with a person trailer", `git commit -m "${SUBJECT}" -m "${HUMAN}"`],
	["--trailer with a person", `git commit -m x --trailer "${HUMAN}"`],
	[
		"--trailer with Signed-off-by",
		`git commit -m x --trailer "Signed-off-by: Ada <ada@example.com>"`,
	],
	["a subject that merely names a model", `git commit -m "docs: how Claude Code hooks work"`],
	["running the tests", "bun run test"],
	["listing files", "ls -la"],
	["git log", "git log --oneline -20"],
	["grepping for the trailer keyword", `grep -rn "${TRAILER_KEY}" .`],
	["installing a dependency", "bun add -d yaml"],
	["git push", "git push origin HEAD"],
	["an empty command", ""],
];

describe("check-no-coauthor --hook: clean shell commands", () => {
	it.each(CLEAN_COMMANDS)("allows %s", (_label, command) => {
		expectAllowed(runHook(NO_COAUTHOR, claude.bash(command)));
	});

	it.each(CLEAN_COMMANDS.slice(0, 5))("allows (Gemini) %s", (_label, command) => {
		expectAllowed(runHook(NO_COAUTHOR, gemini.shell(command)));
	});
});

const FILE_WRITES: [string, Payload][] = [
	["Claude Write of a doc", claude.write("docs/x.md", `# Notes\n\n${AI}\n`)],
	["Claude Write of a changelog bullet", claude.write("CHANGELOG.md", `- ${AI}\n`)],
	["Claude Write of a quoted line", claude.write("docs/x.md", `> ${AI}\n`)],
	["Claude Write of a CRLF file", claude.write("docs/x.md", `a\r\n${AI}\r\nb`)],
	["Claude Edit new_string", claude.edit("docs/x.md", `${AI}\n`)],
	[
		"Claude MultiEdit second edit",
		claude.multiEdit("docs/x.md", [
			{ old_string: "a", new_string: "b" },
			{ old_string: "c", new_string: AI },
		]),
	],
	["Claude NotebookEdit new_source", claude.notebookEdit("n.ipynb", AI)],
	["Gemini write_file content", gemini.writeFile("docs/x.md", AI)],
	["Gemini replace new_string", gemini.replace("docs/x.md", AI)],
	["Copilot create file_text (JSON-encoded)", copilot.create("docs/x.md", AI)],
	["Copilot edit new_str (JSON-encoded)", copilot.edit("docs/x.md", AI)],
	["Copilot VS Code form", copilot.vscodeCreate("docs/x.md", AI)],
	["Cursor Write content", cursor.write("docs/x.md", AI)],
	["Cursor afterFileEdit edits", cursor.afterEdit("docs/x.md", AI)],
	[
		"Codex patch adding a file (+ prefixed lines)",
		codex.applyPatch(patch(["Add File", "docs/x.md", [`+${AI}`]])),
	],
	[
		"Codex patch updating a file",
		codex.applyPatch(patch(["Update File", "docs/x.md", ["@@", ` context`, `+${AI}`]])),
	],
	["a trailer buried in a nested object", { a: { b: [{ c: AI }] } }],
	["a trailer inside JSON-encoded tool_input", { tool_input: JSON.stringify({ content: AI }) }],
	[
		"a trailer inside doubly-encoded JSON",
		{ tool_input: JSON.stringify({ args: JSON.stringify({ text: AI }) }) },
	],
];

describe("check-no-coauthor --hook: file writes (every agent's write tool)", () => {
	it.each(FILE_WRITES)("blocks %s", (_label, payload) => {
		expectDenied(runHook(NO_COAUTHOR, payload));
	});

	it("allows the same writes when the trailer names a person", () => {
		for (const [, payload] of FILE_WRITES) {
			const text = JSON.stringify(payload).replaceAll(
				"Claude <noreply@anthropic.com>",
				"Ada Lovelace <ada@example.com>",
			);
			expectAllowed(runHook(NO_COAUTHOR, text));
		}
	});

	it("does not block writing a human co-author trailer into a doc", () => {
		expectAllowed(runHook(NO_COAUTHOR, claude.write("docs/x.md", `${HUMAN}\n`)));
	});

	it("does not block deleting an existing offending trailer (Edit old_string)", () => {
		expectAllowed(runHook(NO_COAUTHOR, claude.edit("docs/x.md", "", `before\n${AI}\n`)));
	});

	it("does not block deleting it via Gemini replace either", () => {
		expectAllowed(runHook(NO_COAUTHOR, gemini.replace("docs/x.md", "", `${AI}\n`)));
	});

	it("still blocks an Edit that removes one trailer while adding another", () => {
		expectDenied(runHook(NO_COAUTHOR, claude.edit("docs/x.md", AI, `${HUMAN}\n`)));
	});

	it("does not block a Read of a file (no write content)", () => {
		expectAllowed(runHook(NO_COAUTHOR, claude.read("docs/x.md")));
	});
});

describe("check-no-coauthor --hook: deny output", () => {
	it("uses exit code 2, a block decision and the reason on stderr", () => {
		const result = runHook(NO_COAUTHOR, claude.bash(heredoc(AI)));
		const decision = expectDenied(result);
		expect(decision.reason).toContain("Remove the trailer");
	});

	it("is identical for every agent payload shape", () => {
		const reasons = [
			claude.bash(heredoc(AI)),
			gemini.shell(heredoc(AI)),
			copilot.bash(heredoc(AI)),
			cursor.shell(heredoc(AI)),
			codex.shell(heredoc(AI)),
		].map((payload) => expectDenied(runHook(NO_COAUTHOR, payload)).reason);
		expect(new Set(reasons).size).toBe(1);
	});

	it("prints nothing when it allows", () => {
		expect(runHook(NO_COAUTHOR, claude.bash("ls"))).toStrictEqual({
			status: 0,
			stdout: "",
			stderr: "",
		});
	});
});

describe("check-no-coauthor --hook: robustness (it must never break the agent)", () => {
	const inputs: [string, string][] = [
		["empty stdin", ""],
		["non-JSON text", `just text ${AI}`],
		["truncated JSON", '{"tool_input":{"command":"git com'],
		["JSON null", "null"],
		["JSON number", "7"],
		["empty object", "{}"],
		["empty array", "[]"],
		["a payload with no strings", '{"a":1,"b":[1,2,{"c":false}]}'],
		["a string that looks like JSON but is not", '{"tool_input":"{oops"}'],
	];

	it.each(inputs)("exits 0 for %s", (_label, input) => {
		expectAllowed(runHook(NO_COAUTHOR, input));
	});

	it("handles a large payload and still finds a trailer at the very end", () => {
		const padding = "x".repeat(1_000_000);
		expectDenied(runHook(NO_COAUTHOR, claude.write("docs/x.md", `${padding}\n${AI}`)));
	});

	it("handles deeply nested JSON", () => {
		let nested: unknown = AI;
		for (let i = 0; i < 200; i += 1) {
			nested = { n: nested };
		}
		expectDenied(runHook(NO_COAUTHOR, nested));
	});
});

describe("check-no-coauthor CLI modes", () => {
	it("prints usage and exits 64 for an unknown mode", () => {
		const result = run("bun", [NO_COAUTHOR, "--bogus"], {});
		expect(result.status).toBe(64);
		expect(result.stderr).toContain("usage:");
	});

	it("--text rejects a PR body with a banned trailer", () => {
		const result = run("bun", [NO_COAUTHOR, "--text"], { input: `Title\n\nBody\n\n${AI}\n` });
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("text");
	});

	it("--text accepts a PR body with a person", () => {
		const result = run("bun", [NO_COAUTHOR, "--text"], { input: `Title\n\nBody\n\n${HUMAN}\n` });
		expect(result.status).toBe(0);
	});

	it("--message rejects a message file and accepts a clean one", () => {
		const dir = mkdtempSync(path.join(tmpdir(), "msg-"));
		try {
			const bad = path.join(dir, "bad.txt");
			const good = path.join(dir, "good.txt");
			writeFileSync(bad, `${SUBJECT}\n\n${AI}\n`);
			writeFileSync(good, `${SUBJECT}\n\n${HUMAN}\n`);
			expect(run("bun", [NO_COAUTHOR, "--message", bad], {}).status).toBe(1);
			expect(run("bun", [NO_COAUTHOR, "--message", good], {}).status).toBe(0);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("--tree passes on the current repository", () => {
		const result = run("bun", [NO_COAUTHOR, "--tree"], { cwd: fromRoot() });
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/check:no-coauthor ok \(\d+ tracked files\)/u);
	});
});
