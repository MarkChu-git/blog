/**
 * Policy: no `Co-Authored-By` trailer that names an AI model, assistant or vendor, anywhere (commit
 * messages, PR text, tracked files). Commits in this repository are authored by people.
 *
 * One script, five entry points:
 *
 * - `--message <file>` git commit-msg hook: check the message being written
 * - `--range <revs...>` CI: every commit message in the range (`origin/main..HEAD`, `--all`)
 * - `--text` CI: stdin (a PR title/body)
 * - `--tree` CI / local: tracked files (so the trailer cannot hide in docs or fixtures)
 * - `--hook` agent PreToolUse hook (Claude Code, Codex, Gemini CLI, Copilot, Cursor): read the
 *   tool-call JSON from stdin and block the call if any string in it carries such a trailer. Exit
 *   code 2 + reason on stderr, plus a Codex-schema deny decision on stdout.
 *
 * The trailer name and the AI names are matched case-insensitively. The pattern is assembled from
 * parts so that this file never contains a line that would match itself.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const TRAILER = /^[\s>*-]*co-?authored-?by\s*:(.*)$/imu;
const AI_NAMES = [
	"claude",
	"anthropic",
	"opus",
	"sonnet",
	"haiku",
	"fable",
	"gpt",
	"openai",
	"codex",
	"gemini",
	"bard",
	"copilot",
	"llama",
	"mistral",
	"mixtral",
	"deepseek",
	"qwen",
	"grok",
	"cursor",
	"aider",
	"devin",
	"cline",
	"windsurf",
	"chatgpt",
	"ai",
	"llm",
];
// Whole words only, so "Hubbard" (bard), "cursory" (cursor) or "Gpta" do not match; versioned
// forms such as gpt-4, gpt4 or claude-3 do.
const AI_NAME = new RegExp(String.raw`\b(?:${AI_NAMES.join("|")})(?:-?\d[\w.]*)?\b`, "iu");
// A trailer that is just "Assistant" / "AI Assistant" names a bot, but "Assistant Professor Lee"
// is a person, so the bare word is only matched when it is the whole name.
const BARE_ASSISTANT = /^\s*(?:an?\s+|the\s+)?(?:(?:ai|coding|code)\s+)?assistant\s*(?:<.*)?$/iu;
const AI_EMAIL = /@(?:anthropic|openai|x)\.(?:com|ai)\b/iu;

const HELP =
	"Co-author trailers naming an AI model are not allowed in this repository. Remove the trailer.";

/** The offending trailer lines in a block of text. */
export function findOffenders(text: string): string[] {
	const out: string[] = [];
	for (const line of text.split(/\r?\n/u)) {
		const match = TRAILER.exec(line);
		if (
			match &&
			(AI_NAME.test(match[1]) || BARE_ASSISTANT.test(match[1]) || AI_EMAIL.test(match[1]))
		) {
			out.push(line.trim());
		}
	}
	return out;
}

/**
 * Looser matcher for agent tool calls. Inside a shell command or a patch the trailer is rarely at
 * the start of a line (`git commit -m x -m "<trailer>"`, `--trailer '<trailer>'`, `echo
 * '<trailer>'`, `$'x\\n\\n<trailer>'`, a `+<trailer>` line of a patch), so look for the keyword
 * anywhere and read the value up to the end of the line or the closing quote. Lines a patch removes
 * are not writes.
 */
const TRAILER_ANYWHERE = /co-?authored-?by\s*:([^\n\r"'`]*)/giu;
const PATCH_REMOVAL = /^-(?!-)/u;

export function findOffendersInToolText(text: string): string[] {
	const isPatch = text.includes("*** Begin Patch");
	const out: string[] = [];
	// A literal backslash-n (escape sequences inside quotes) separates lines as well.
	for (const segment of text.split(/\r?\n|\\n/u)) {
		if (isPatch && PATCH_REMOVAL.test(segment)) {
			continue;
		}
		for (const match of segment.matchAll(TRAILER_ANYWHERE)) {
			if (AI_NAME.test(match[1]) || BARE_ASSISTANT.test(match[1]) || AI_EMAIL.test(match[1])) {
				out.push(match[0].trim());
			}
		}
	}
	return out;
}

function report(where: string, offenders: string[]): never {
	console.error(`${HELP}\n`);
	console.error(`  ${where}`);
	for (const line of offenders) {
		console.error(`    ${line}`);
	}
	process.exit(1);
}

function git(args: string[]): string {
	return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

function checkMessageFile(path: string): never {
	const offenders = findOffenders(readFileSync(path, "utf8"));
	if (offenders.length > 0) {
		report("commit message", offenders);
	}
	process.exit(0);
}

function checkRange(revs: string[]): never {
	const bad: string[] = [];
	// %x00 separates commits so that message bodies can contain anything.
	const log = git(["log", "--format=%H%x1f%B%x00", ...revs]);
	let count = 0;
	for (const entry of log.split("\0")) {
		const trimmed = entry.trim();
		const sep = trimmed.indexOf("\u001F");
		if (sep === -1) {
			continue;
		}
		const hash = trimmed.slice(0, sep);
		const body = trimmed.slice(sep + 1);
		count++;
		const offenders = findOffenders(body);
		if (offenders.length > 0) {
			bad.push(`${hash.slice(0, 10)}: ${offenders.join(" | ")}`);
		}
	}
	if (bad.length > 0) {
		report("commits with a banned co-author trailer (rewrite them)", bad);
	}
	console.log(`check:no-coauthor ok (${count} commits)`);
	process.exit(0);
}

async function checkStdin(): Promise<never> {
	const offenders = findOffenders(await Bun.stdin.text());
	if (offenders.length > 0) {
		report("text", offenders);
	}
	process.exit(0);
}

function checkTree(): never {
	const files = git(["ls-files", "--cached", "-z"]).split("\0").filter(Boolean);
	const bad: string[] = [];
	for (const file of files) {
		if (/\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|zip|lock)$/iu.test(file)) {
			continue;
		}
		let text: string;
		try {
			text = readFileSync(file, "utf8");
		} catch {
			continue;
		}
		const offenders = findOffenders(text);
		if (offenders.length > 0) {
			bad.push(`${file}: ${offenders.join(" | ")}`);
		}
	}
	if (bad.length > 0) {
		report("tracked files", bad);
	}
	console.log(`check:no-coauthor ok (${files.length} tracked files)`);
	process.exit(0);
}

/** Keys that hold text a tool call removes; deleting an offending trailer must stay possible. */
const REMOVED_TEXT_KEYS = new Set(["old_string", "oldString", "old_str", "old_text"]);

function collectStrings(value: unknown, out: string[]): void {
	if (typeof value === "string") {
		out.push(value);
		// Some agents send arguments as a JSON-encoded string.
		if (/^\s*[{[]/u.test(value)) {
			try {
				collectStrings(JSON.parse(value), out);
			} catch {
				/* not JSON */
			}
		}
	} else if (Array.isArray(value)) {
		for (const item of value) {
			collectStrings(item, out);
		}
	} else if (value && typeof value === "object") {
		for (const [key, item] of Object.entries(value)) {
			if (!REMOVED_TEXT_KEYS.has(key)) {
				collectStrings(item, out);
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
	const strings: string[] = [];
	collectStrings(payload, strings);
	const offenders = strings.flatMap((s) => findOffendersInToolText(s));
	if (offenders.length > 0) {
		const reason = `Blocked: ${HELP} (${offenders[0]})`;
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

if (import.meta.main) {
	const args = process.argv.slice(2);
	const mode = args[0];
	if (mode === "--hook") {
		await guardToolCall();
	} else if (mode === "--message" && args[1]) {
		checkMessageFile(args[1]);
	} else if (mode === "--range" && args.length > 1) {
		checkRange(args.slice(1));
	} else if (mode === "--text") {
		await checkStdin();
	} else if (mode === "--tree") {
		checkTree();
	} else {
		console.error(
			"usage: check-no-coauthor.ts --message <file> | --range <revs...> | --text | --tree | --hook",
		);
		process.exit(64);
	}
}
