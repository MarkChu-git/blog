/**
 * TypeScript-only guard: no .js / .jsx / .mjs / .cjs files in this repo. Generated JS must be
 * gitignored.
 *
 * One script, three entry points: bun .agents/hooks/check-no-js.ts scan tracked files (CI,
 * pre-commit hook) bun .agents/hooks/check-no-js.ts --hook agent PreToolUse hook: read the
 * tool-call JSON from stdin, block if it would write JS
 *
 * --hook is agent-agnostic. It does not look at tool names; it collects every file path found in
 * the payload (`file_path`, `path`, `notebook_path`, Codex-style `*** Add File: x` patch headers,
 * JSON-encoded `toolArgs`, ...) and blocks the call: exit code 2 + reason on stderr (Claude Code,
 * Gemini CLI, Copilot, Cursor), plus a Codex-schema deny decision on stdout.
 *
 * Wired up in: .claude/settings.json, .codex/hooks.json, .gemini/settings.json,
 * .github/hooks/no-js.json (Copilot), .cursor/hooks.json.
 */
import { execFileSync } from "node:child_process";

const JS_EXT = /\.(?:js|jsx|mjs|cjs)$/iu;
const PATH_KEYS = new Set(["file_path", "filePath", "path", "notebook_path", "target_file"]);
const PATCH_HEADER = /^\*\*\* (?:Add File|Update File|Move to): (.+)$/gmu;
const IGNORED = /(?:^|[\\/])(?:node_modules|\.cloudflare|\.astro|dist)[\\/]/u;

const HELP =
	"This repo is TypeScript-only: use .ts / .tsx / .astro instead of .js / .jsx / .mjs / .cjs.";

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
		for (const file of offenders) {
			console.error(`  - ${file}`);
		}
		console.error(`\n${HELP} Gitignore generated output.`);
		process.exit(1);
	}
	console.log(`check:no-js ok (${tracked.length} tracked files, no JavaScript)`);
	process.exit(0);
}

function collectPaths(value: unknown, out: Set<string>): void {
	if (typeof value === "string") {
		for (const match of value.matchAll(PATCH_HEADER)) {
			out.add(match[1].trim());
		}
		// Some agents (e.g. Copilot `toolArgs`) send arguments as a JSON string.
		if (/^\s*[{[]/u.test(value)) {
			try {
				collectPaths(JSON.parse(value), out);
			} catch {
				/* not JSON */
			}
		}
	} else if (Array.isArray(value)) {
		for (const item of value) {
			collectPaths(item, out);
		}
	} else if (value && typeof value === "object") {
		for (const [key, item] of Object.entries(value)) {
			if (PATH_KEYS.has(key) && typeof item === "string") {
				out.add(item);
			} else {
				collectPaths(item, out);
			}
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
		const reason = `Blocked: refusing to write JavaScript (${offenders.join(", ")}). ${HELP}`;
		console.log(
			JSON.stringify({
				decision: "block",
				reason,
				hookSpecificOutput: {
					hookEventName: "PreToolUse",
					permissionDecision: "deny",
					permissionDecisionReason: reason,
				},
			}),
		);
		console.error(reason);
		process.exit(2);
	}
	process.exit(0);
}

if (process.argv.includes("--hook")) {
	await guardToolCall();
} else {
	scanTracked();
}
