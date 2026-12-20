import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { fromRoot, ROOT } from "./helpers/paths";
import { claude, codex, copilot, cursor, gemini, patch, type Payload } from "./helpers/payloads";
import { cleanEnv, run } from "./helpers/spawn";
import { trailer } from "./helpers/trailers";

type Policy = "no-js" | "no-coauthor";

interface Wiring {
	agent: string;
	policy: Policy;
	command: string;
	matcher?: string;
}

function readJson(path: string): unknown {
	return JSON.parse(readFileSync(fromRoot(path), "utf8"));
}

function policyOf(command: string): Policy {
	return command.includes("check-no-js") ? "no-js" : "no-coauthor";
}

interface HookEntry {
	matcher?: string;
	hooks?: { command?: string; bash?: string }[];
	command?: string;
	bash?: string;
}

function entriesOf(path: string, event: string): HookEntry[] {
	const json = readJson(path) as { hooks: Record<string, HookEntry[]> };
	return json.hooks[event];
}

/** Flatten an agent config into one record per (policy, command). */
function wirings(): Wiring[] {
	const out: Wiring[] = [];
	const nested = (agent: string, path: string, event: string) => {
		for (const entry of entriesOf(path, event)) {
			for (const hook of entry.hooks ?? []) {
				const command = hook.command ?? "";
				out.push({ agent, policy: policyOf(command), command, matcher: entry.matcher });
			}
		}
	};
	nested("claude", ".claude/settings.json", "PreToolUse");
	nested("codex", ".codex/hooks.json", "PreToolUse");
	nested("gemini", ".gemini/settings.json", "BeforeTool");
	for (const entry of entriesOf(".cursor/hooks.json", "preToolUse")) {
		out.push({
			agent: "cursor",
			policy: policyOf(entry.command ?? ""),
			command: entry.command ?? "",
		});
	}
	for (const entry of entriesOf(".github/hooks/no-js.json", "preToolUse")) {
		out.push({ agent: "copilot", policy: policyOf(entry.bash ?? ""), command: entry.bash ?? "" });
	}
	return out;
}

const ALL = wirings();
const AGENTS = ["claude", "codex", "gemini", "cursor", "copilot"];
const POLICIES: Policy[] = ["no-js", "no-coauthor"];

describe("agent hook configuration: every agent enforces both policies", () => {
	it.each(AGENTS.flatMap((agent) => POLICIES.map((policy): [string, Policy] => [agent, policy])))(
		"%s wires %s",
		(agent, policy) => {
			const found = ALL.filter((w) => w.agent === agent && w.policy === policy);
			expect(found).toHaveLength(1);
		},
	);

	it.each(ALL.map((w): [string, Policy, string] => [w.agent, w.policy, w.command]))(
		"%s/%s runs the script in --hook mode from an existing file",
		(_agent, policy, command) => {
			expect(command).toMatch(/\.agents\/hooks\/check-no-(?:js|coauthor)\.ts"? --hook$/u);
			expect(existsSync(fromRoot(`.agents/hooks/check-${policy}.ts`))).toBe(true);
		},
	);

	it("uses the bun runtime everywhere (the scripts import bun-only APIs)", () => {
		for (const w of ALL) {
			expect(w.command.startsWith("bun ")).toBe(true);
		}
	});

	it("keeps every config file valid JSON with a version where the agent requires one", () => {
		expect((readJson(".cursor/hooks.json") as { version: number }).version).toBe(1);
		expect((readJson(".github/hooks/no-js.json") as { version: number }).version).toBe(1);
	});

	it("gives Copilot a hook timeout so a hung bun cannot stall the agent", () => {
		const hooks = entriesOf(".github/hooks/no-js.json", "preToolUse") as (HookEntry & {
			timeoutSec?: number;
		})[];
		for (const hook of hooks) {
			expect(hook.timeoutSec).toBeGreaterThan(0);
			expect(hook.timeoutSec).toBeLessThanOrEqual(30);
		}
	});

	it("keeps the Copilot PowerShell command identical to the bash one", () => {
		for (const hook of entriesOf(".github/hooks/no-js.json", "preToolUse") as (HookEntry & {
			powershell?: string;
		})[]) {
			expect(hook.powershell).toBe(hook.bash);
		}
	});
});

const claudeMatchers = (policy: Policy) =>
	new RegExp(`^(?:${ALL.find((w) => w.agent === "claude" && w.policy === policy)?.matcher})$`, "u");
const geminiMatchers = (policy: Policy) =>
	new RegExp(`^(?:${ALL.find((w) => w.agent === "gemini" && w.policy === policy)?.matcher})$`, "u");

describe("agent hook configuration: matchers cover the right tools", () => {
	it.each(["Write", "Edit", "MultiEdit", "NotebookEdit"])("claude no-js matches %s", (tool) => {
		expect(claudeMatchers("no-js").test(tool)).toBe(true);
	});

	it.each(["Bash", "Write", "Edit", "MultiEdit", "NotebookEdit"])(
		"claude no-coauthor matches %s",
		(tool) => {
			expect(claudeMatchers("no-coauthor").test(tool)).toBe(true);
		},
	);

	it.each(["Read", "Grep", "Glob", "WebFetch", "Task"])("claude no-js ignores %s", (tool) => {
		expect(claudeMatchers("no-js").test(tool)).toBe(false);
	});

	it.each(["Read", "Grep", "Glob"])("claude no-coauthor ignores read-only %s", (tool) => {
		expect(claudeMatchers("no-coauthor").test(tool)).toBe(false);
	});

	it.each(["write_file", "replace"])("gemini no-js matches %s", (tool) => {
		expect(geminiMatchers("no-js").test(tool)).toBe(true);
	});

	it.each(["run_shell_command", "write_file", "replace"])(
		"gemini no-coauthor matches %s",
		(tool) => {
			expect(geminiMatchers("no-coauthor").test(tool)).toBe(true);
		},
	);

	it.each(["read_file", "list_directory", "run_shell_command"])(
		"gemini no-js ignores %s",
		(tool) => {
			expect(geminiMatchers("no-js").test(tool)).toBe(false);
		},
	);
});

/** Run the configured command exactly as the agent would: through a shell, with its env var. */
function execConfigured(agent: string, policy: Policy, payload: Payload) {
	const wiring = ALL.find((w) => w.agent === agent && w.policy === policy);
	expect(wiring, `${agent}/${policy} is configured`).toBeDefined();
	return run("sh", ["-c", wiring?.command ?? "false"], {
		cwd: ROOT,
		input: JSON.stringify(payload),
		env: cleanEnv({ CLAUDE_PROJECT_DIR: ROOT, GEMINI_PROJECT_DIR: ROOT }),
	});
}

const AI = trailer("Claude <noreply@anthropic.com>");
const MESSAGE = `git commit -m "$(cat <<'EOF'\nfeat: x\n\n${AI}\nEOF\n)"`;

describe("agent hook configuration: the configured command really blocks (end to end)", () => {
	const jsWrites: [string, Payload][] = [
		["claude", claude.write("src/x.js")],
		["codex", codex.applyPatch(patch(["Add File", "src/x.js", ["+a"]]))],
		["gemini", gemini.writeFile("src/x.js")],
		["cursor", cursor.write("src/x.js")],
		["copilot", copilot.create("src/x.js")],
	];

	it.each(jsWrites)(
		"%s: a .js write exits 2 through the configured no-js command",
		(agent, payload) => {
			const result = execConfigured(agent, "no-js", payload);
			expect(result.status, result.stderr).toBe(2);
			expect(result.stderr).toContain("TypeScript-only");
		},
	);

	it.each(jsWrites)("%s: the configured no-js command allows the .ts twin", (agent, payload) => {
		const text = JSON.stringify(payload).replaceAll("x.js", "x.ts");
		const result = execConfigured(agent, "no-js", JSON.parse(text) as Payload);
		expect(result.status, result.stderr).toBe(0);
	});

	const commits: [string, Payload][] = [
		["claude", claude.bash(MESSAGE)],
		["codex", codex.shell(["bash", "-lc", MESSAGE])],
		["gemini", gemini.shell(MESSAGE)],
		["cursor", cursor.shell(MESSAGE)],
		["copilot", copilot.bash(MESSAGE)],
	];

	it.each(commits)(
		"%s: an AI-trailer commit exits 2 through the configured no-coauthor command",
		(agent, payload) => {
			const result = execConfigured(agent, "no-coauthor", payload);
			expect(result.status, result.stderr).toBe(2);
			expect(result.stderr).toContain("Blocked:");
		},
	);

	it.each(commits)(
		"%s: the configured no-coauthor command allows the same commit without it",
		(agent, payload) => {
			const text = JSON.stringify(payload).replaceAll(AI, "Reviewed-by: Ada Lovelace");
			const result = execConfigured(agent, "no-coauthor", JSON.parse(text) as Payload);
			expect(result.status, result.stderr).toBe(0);
		},
	);
});
