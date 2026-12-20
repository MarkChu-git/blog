import { spawnSync } from "node:child_process";

import { describe, expect, it } from "vite-plus/test";

const SCRIPT = ".agents/hooks/check-no-js.ts";

function hook(payload: unknown) {
	return spawnSync("bun", [SCRIPT, "--hook"], { input: JSON.stringify(payload), encoding: "utf8" });
}

describe("check-no-js agent hook", () => {
	it("blocks writing a JavaScript file (Claude / Gemini style)", () => {
		const r = hook({ tool_name: "Write", tool_input: { file_path: "src/x.js", content: "" } });
		expect(r.status).toBe(2);
		expect(r.stderr).toContain("TypeScript-only");
	});

	it("blocks .mjs and .cjs", () => {
		expect(hook({ tool_input: { path: "a/b.mjs" } }).status).toBe(2);
		expect(hook({ tool_input: { target_file: "a/b.cjs" } }).status).toBe(2);
	});

	it("blocks a Codex patch that adds a JS file", () => {
		const patch = "*** Begin Patch\n*** Add File: tools/run.js\n+x\n*** End Patch";
		expect(hook({ tool_input: { command: patch } }).status).toBe(2);
	});

	it("blocks a Codex patch that renames a file to JavaScript", () => {
		const patch =
			"*** Begin Patch\n*** Update File: tools/run.ts\n*** Move to: tools/run.js\n@@\n x\n*** End Patch";
		expect(hook({ tool_input: { command: patch } }).status).toBe(2);
	});

	it("allows a Codex patch that renames a file to TypeScript", () => {
		const patch =
			"*** Begin Patch\n*** Update File: tools/run.ts\n*** Move to: tools/exec.ts\n@@\n x\n*** End Patch";
		expect(hook({ tool_input: { command: patch } }).status).toBe(0);
	});

	it("allows TypeScript, TSX and Astro", () => {
		expect(hook({ tool_input: { file_path: "src/x.ts" } }).status).toBe(0);
		expect(hook({ tool_input: { file_path: "src/x.tsx" } }).status).toBe(0);
		expect(hook({ tool_input: { file_path: "src/x.astro" } }).status).toBe(0);
	});

	it("ignores JS inside node_modules and build output", () => {
		expect(hook({ tool_input: { file_path: "node_modules/x/index.js" } }).status).toBe(0);
		expect(hook({ tool_input: { file_path: ".cloudflare/output/a.js" } }).status).toBe(0);
	});

	it("does not crash on non-JSON input", () => {
		const r = spawnSync("bun", [SCRIPT, "--hook"], { input: "not json", encoding: "utf8" });
		expect(r.status).toBe(0);
	});
});

describe("check-no-js repository scan", () => {
	it("passes on the current tree", () => {
		const r = spawnSync("bun", [SCRIPT], { encoding: "utf8" });
		expect(r.status).toBe(0);
	});
});
