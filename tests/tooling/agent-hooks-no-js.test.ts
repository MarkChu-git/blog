import { describe, expect, it } from "vite-plus/test";

import { expectAllowed, expectDenied, NO_JS, runHook } from "./helpers/hooks";
import { fromRoot } from "./helpers/paths";
import { claude, codex, copilot, cursor, gemini, patch, type Payload } from "./helpers/payloads";
import { run } from "./helpers/spawn";

const JS_WRITES: [string, Payload | unknown[], string][] = [
	["Claude Write .js", claude.write("src/new.js", "export {};"), "src/new.js"],
	["Claude Write .mjs", claude.write("scripts/run.mjs"), "scripts/run.mjs"],
	["Claude Write .cjs", claude.write("tools/x.cjs"), "tools/x.cjs"],
	["Claude Write .jsx", claude.write("src/App.jsx"), "src/App.jsx"],
	["Claude Write upper-case extension", claude.write("src/NEW.JS"), "src/NEW.JS"],
	["Claude Write absolute path", claude.write("/repo/src/abs.js"), "/repo/src/abs.js"],
	["Claude Write Windows path", claude.write(String.raw`C:\repo\src\win.js`), "win.js"],
	["Claude Edit of a .js file", claude.edit("src/old.js", "x"), "src/old.js"],
	[
		"Claude MultiEdit of a .mjs file",
		claude.multiEdit("a.mjs", [{ old_string: "a", new_string: "b" }]),
		"a.mjs",
	],
	["Claude NotebookEdit targeting a .js path", claude.notebookEdit("nb.js"), "nb.js"],
	["Gemini write_file .js", gemini.writeFile("src/g.js"), "src/g.js"],
	["Gemini replace in .cjs", gemini.replace("src/g.cjs"), "src/g.cjs"],
	["Copilot create .js (JSON-encoded toolArgs)", copilot.create("src/c.js"), "src/c.js"],
	["Copilot edit .jsx (JSON-encoded toolArgs)", copilot.edit("src/c.jsx"), "src/c.jsx"],
	["Copilot VS Code form with filePath", copilot.vscodeCreate("src/v.mjs"), "src/v.mjs"],
	["Cursor Write .js", cursor.write("src/cu.js"), "src/cu.js"],
	["Cursor afterFileEdit with top-level file_path", cursor.afterEdit("src/cu.mjs"), "src/cu.mjs"],
	[
		"Codex apply_patch Add File",
		codex.applyPatch(patch(["Add File", "src/cx.js", ["+x"]])),
		"src/cx.js",
	],
	[
		"Codex apply_patch Update File",
		codex.applyPatch(patch(["Update File", "src/cx.mjs", ["@@", "-a", "+b"]])),
		"src/cx.mjs",
	],
	[
		"Codex apply_patch where only the second file is JS",
		codex.applyPatch(patch(["Add File", "ok.ts", ["+a"]], ["Add File", "bad.cjs", ["+b"]])),
		"bad.cjs",
	],
	["target_file key", { tool_input: { target_file: "t.js" } }, "t.js"],
	["path key", { tool_input: { path: "p.js" } }, "p.js"],
	["filePath key", { tool_input: { filePath: "fp.js" } }, "fp.js"],
	["notebook_path key", { tool_input: { notebook_path: "n.mjs" } }, "n.mjs"],
	[
		"a path nested several levels deep",
		{ a: { b: [{ c: { file_path: "deep/x.js" } }] } },
		"deep/x.js",
	],
	[
		"tool_input given as a JSON string",
		{ tool_input: JSON.stringify({ file_path: "str.js" }) },
		"str.js",
	],
	["a top-level array payload", [{ file_path: "arr.js" }], "arr.js"],
];

describe("check-no-js --hook: blocks JavaScript writes", () => {
	it.each(JS_WRITES)("%s", (_label, payload, offender) => {
		const decision = expectDenied(runHook(NO_JS, payload), offender);
		expect(decision.reason).toContain("TypeScript-only");
	});

	it("lists every offending path in the reason", () => {
		const payload = codex.applyPatch(
			patch(
				["Add File", "one.js", ["+a"]],
				["Add File", "two.mjs", ["+b"]],
				["Add File", "ok.ts", ["+c"]],
			),
		);
		const decision = expectDenied(runHook(NO_JS, payload));
		expect(decision.reason).toContain("one.js");
		expect(decision.reason).toContain("two.mjs");
		expect(decision.reason).not.toContain("ok.ts");
	});

	it("blocks a Codex patch that renames a file to .js", () => {
		const renamed = patch(["Update File", "src/a.ts", ["*** Move to: src/a.js", "@@", "-a", "+b"]]);
		expectDenied(runHook(NO_JS, codex.applyPatch(renamed)), "src/a.js");
	});
});

const ALLOWED: [string, Payload][] = [
	["Claude Write .ts", claude.write("src/new.ts", "export {};")],
	["Claude Write .tsx", claude.write("src/App.tsx")],
	["Claude Write .astro", claude.write("src/pages/index.astro")],
	["Claude Write .mts", claude.write("src/a.mts")],
	["Claude Write .json", claude.write("package.json", "{}")],
	["Claude Write .md", claude.write("README.md", "# hi")],
	["Claude Write .css", claude.write("src/style.css")],
	["Claude Write a source map name", claude.write("dist/app.js.map")],
	["Claude Write a file called js", claude.write("docs/js")],
	["Claude Edit .ts", claude.edit("src/a.ts", "const a = 1;")],
	["Claude MultiEdit .tsx", claude.multiEdit("a.tsx", [{ old_string: "a", new_string: "b" }])],
	["Claude Read of a .js file", claude.read("node_modules/x/index.js")],
	["Claude Bash with no paths", claude.bash("bun run test")],
	["Gemini write_file .ts", gemini.writeFile("src/g.ts")],
	["Copilot create .ts", copilot.create("src/c.ts")],
	["Cursor Write .astro", cursor.write("src/cu.astro")],
	["Codex Add File .ts", codex.applyPatch(patch(["Add File", "src/cx.ts", ["+x"]]))],
	[
		"Codex Delete File of a .js file (removing JS is good)",
		codex.applyPatch(patch(["Delete File", "old.js"])),
	],
	[
		"file content that merely mentions a .js name",
		claude.write("docs/notes.md", "see foo.js and bar.mjs"),
	],
	["a path inside node_modules", claude.write("node_modules/pkg/index.js")],
	["a nested node_modules path", claude.write("apps/web/node_modules/pkg/index.mjs")],
	["a Windows-style node_modules path", claude.write(String.raw`C:\repo\node_modules\p\i.js`)],
	["generated build output .cloudflare", claude.write(".cloudflare/output/v1/a.js")],
	["generated astro cache", claude.write(".astro/chunks/a.js")],
	["a dist folder", claude.write("dist/index.js")],
];

describe("check-no-js --hook: allows everything else", () => {
	it.each(ALLOWED)("%s", (_label, payload) => {
		expectAllowed(runHook(NO_JS, payload));
	});

	it("writes nothing to stdout or stderr when it allows", () => {
		const result = runHook(NO_JS, claude.write("src/a.ts"));
		expect(result).toStrictEqual({ status: 0, stdout: "", stderr: "" });
	});
});

describe("check-no-js --hook: robustness (it must never break the agent)", () => {
	const inputs: [string, string][] = [
		["empty stdin", ""],
		["whitespace", "   \n"],
		["non-JSON text", "definitely not json"],
		["truncated JSON", '{"tool_input":{"file_path":"a.j'],
		["JSON null", "null"],
		["JSON number", "42"],
		["JSON boolean", "true"],
		["empty object", "{}"],
		["empty array", "[]"],
		["a bare string", '"src/a.js"'],
		["a path key holding a non-string", '{"tool_input":{"file_path":123}}'],
		["a path key holding null", '{"tool_input":{"file_path":null}}'],
		["a string that looks like JSON but is not", '{"tool_input":"{oops"}'],
	];

	it.each(inputs)("exits 0 for %s", (_label, input) => {
		expectAllowed(runHook(NO_JS, input));
	});

	it("handles a very large payload without crashing", () => {
		const big = claude.write("src/big.ts", "x".repeat(2_000_000));
		expectAllowed(runHook(NO_JS, big));
	});

	it("still finds a JS path in a very large payload", () => {
		const big = claude.write("src/big.js", "x".repeat(2_000_000));
		expectDenied(runHook(NO_JS, big), "src/big.js");
	});

	it("handles unicode paths", () => {
		expectAllowed(runHook(NO_JS, claude.write("src/日本語.ts")));
		expectDenied(runHook(NO_JS, claude.write("src/日本語.js")), "日本語.js");
	});
});

describe("check-no-js --hook: documented limits (the pre-commit hook and CI are the net)", () => {
	const shell: [string, Payload][] = [
		["Claude Bash touch", claude.bash("touch src/shell.js")],
		["Claude Bash redirect", claude.bash("echo 'export {}' > src/shell.mjs")],
		["Codex shell array", codex.shell(["bash", "-lc", "tee src/shell.cjs < /dev/null"])],
		["Gemini shell", gemini.shell("mv a.ts a.js")],
		["Cursor beforeShellExecution", cursor.shell("cp a.ts a.js")],
		["Copilot bash", copilot.bash("cat > x.jsx <<EOF\nEOF")],
	];

	it.each(shell)("does not inspect shell commands: %s", (_label, payload) => {
		expectAllowed(runHook(NO_JS, payload));
	});
});

describe("check-no-js repository scan mode", () => {
	it("is the default mode and does not read stdin", () => {
		const result = run("bun", [NO_JS], { cwd: fromRoot(), input: "" });
		expect(result.status).toBe(0);
		expect(result.stdout).toMatch(/^check:no-js ok \(\d+ tracked files, no JavaScript\)$/mu);
	});
});
