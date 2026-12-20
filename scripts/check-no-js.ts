/**
 * TypeScript-only guard: no .js / .jsx / .mjs / .cjs files in this repo.
 * Generated JS must be gitignored.
 *
 * One script, three entry points:
 *   bun scripts/check-no-js.ts         scan tracked files (CI, pre-commit hook)
 *   bun scripts/check-no-js.ts --hook  agent PreToolUse hook: read the tool-call
 *                                      JSON from stdin, block if it would write JS
 *
 * --hook is agent-agnostic. It does not look at tool names; it collects every
 * file path found in the payload (`file_path`, `path`, `notebook_path`,
 * Codex-style `*** Add File: x` patch headers, ...) and exits 2 with the
 * reason on stderr, which Claude Code and Codex treat as "block this call".
 */
import { execFileSync } from "node:child_process";

const JS_EXT = /\.(?:js|jsx|mjs|cjs)$/i;
const PATH_KEYS = new Set(["file_path", "filePath", "path", "notebook_path", "target_file"]);
const PATCH_HEADER = /^\*\*\* (?:Add|Update) File: (.+)$/gm;
const IGNORED = /(?:^|[\\/])(?:node_modules|\.cloudflare|\.astro|dist)[\\/]/;

const HELP = "This repo is TypeScript-only: use .ts / .tsx / .astro instead of .js / .jsx / .mjs / .cjs.";

function scanTracked(): never {
	const tracked = execFileSync("git", ["ls-files", "--cached", "-z"], {
		encoding: "utf8",
		maxBuffer: 64 * 1024 * 1024,
	})
		.split("\0")
		.filter(Boolean);
	const offenders = tracked.filter((file) => JS_EXT.test(file));

	if (offenders.length > 0) {
		console.error("JavaScript files are not allowed in this repository:\n");
		for (const file of offenders) console.error(`  - ${file}`);
		console.error(`\n${HELP} Gitignore generated output.`);
		process.exit(1);
	}
	console.log(`check:no-js ok (${tracked.length} tracked files, no JavaScript)`);
	process.exit(0);
}

function collectPaths(value: unknown, out: Set<string>): void {
	if (typeof value === "string") {
		for (const match of value.matchAll(PATCH_HEADER)) out.add(match[1].trim());
	} else if (Array.isArray(value)) {
		for (const item of value) collectPaths(item, out);
	} else if (value && typeof value === "object") {
		for (const [key, item] of Object.entries(value)) {
			if (PATH_KEYS.has(key) && typeof item === "string") out.add(item);
			else collectPaths(item, out);
		}
	}
}

async function guardToolCall(): Promise<never> {
	const raw = await Bun.stdin.text();
	let payload: unknown;
	try {
		payload = JSON.parse(raw);
	} catch {
		process.exit(0); // not a JSON payload: never break the agent
	}

	const paths = new Set<string>();
	collectPaths(payload, paths);
	const offenders = [...paths].filter((p) => JS_EXT.test(p) && !IGNORED.test(p));

	if (offenders.length > 0) {
		console.error(`Blocked: refusing to write JavaScript (${offenders.join(", ")}). ${HELP}`);
		process.exit(2);
	}
	process.exit(0);
}

if (process.argv.includes("--hook")) await guardToolCall();
else scanTracked();
