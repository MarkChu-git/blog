import { expect } from "vite-plus/test";

import { fromRoot } from "./paths";
import { run, type RunResult } from "./spawn";

export const NO_JS = fromRoot(".agents/hooks/check-no-js.ts");
export const NO_COAUTHOR = fromRoot(".agents/hooks/check-no-coauthor.ts");

/** Run an agent hook script in `--hook` mode with `payload` (object or raw string) on stdin. */
export function runHook(script: string, payload: unknown): RunResult {
	const input = typeof payload === "string" ? payload : JSON.stringify(payload);
	return run("bun", [script, "--hook"], { cwd: fromRoot(), input });
}

interface DenyDecision {
	decision: string;
	reason: string;
	hookSpecificOutput: {
		hookEventName: string;
		permissionDecision: string;
		permissionDecisionReason: string;
	};
}

/** Assert the hook blocked the call in the format every supported agent understands. */
export function expectDenied(result: RunResult, reasonIncludes?: string): DenyDecision {
	expect(result.status, `stderr: ${result.stderr}`).toBe(2);
	const decision = JSON.parse(result.stdout) as DenyDecision;
	expect(Object.keys(decision).toSorted()).toStrictEqual([
		"decision",
		"hookSpecificOutput",
		"reason",
	]);
	expect(decision.decision).toBe("block");
	expect(decision.reason).toMatch(/^Blocked: /u);
	expect(decision.hookSpecificOutput).toStrictEqual({
		hookEventName: "PreToolUse",
		permissionDecision: "deny",
		permissionDecisionReason: decision.reason,
	});
	// Claude Code, Gemini, Copilot and Cursor read the reason from stderr on exit code 2.
	expect(result.stderr.trim()).toBe(decision.reason);
	if (reasonIncludes !== undefined) {
		expect(decision.reason).toContain(reasonIncludes);
	}
	return decision;
}

/** Assert the hook let the call through silently. */
export function expectAllowed(result: RunResult): void {
	expect(result.status, `stderr: ${result.stderr}`).toBe(0);
	expect(result.stdout).toBe("");
	expect(result.stderr).toBe("");
}
