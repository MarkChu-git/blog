import { afterAll, afterEach, beforeAll, describe, expect, it } from "vite-plus/test";

import {
	cloneTemplate,
	createTemplate,
	gitEnv,
	removeTemplate,
	type TempRepo,
} from "./helpers/repo";
import { run } from "./helpers/spawn";
import { message, SUBJECT, TRAILER_KEY, trailer } from "./helpers/trailers";

let template = "";
const repos: TempRepo[] = [];

function fresh(): TempRepo {
	const repo = cloneTemplate(template);
	repos.push(repo);
	return repo;
}

/** Commit the staged change with `message` through `git commit -F`. */
function commitFile(repo: TempRepo, text: string, ...extra: string[]) {
	repo.stage();
	return repo.git("commit", "-F", repo.messageFile(text), ...extra);
}

beforeAll(() => {
	template = createTemplate();
});

afterEach(() => {
	for (const repo of repos.splice(0)) {
		repo.remove();
	}
});

afterAll(() => {
	removeTemplate(template);
});

const MODEL_TRAILERS: [string, string][] = [
	["Claude with an Anthropic address", "Claude <noreply@anthropic.com>"],
	["Claude with a version", "Claude Sonnet 5.5 <noreply@anthropic.com>"],
	["Claude Opus", "Claude Opus 4.1 <noreply@anthropic.com>"],
	["Claude Haiku", "Claude Haiku 5.5"],
	["Claude Fable", "Claude Fable 5.2 <noreply@anthropic.com>"],
	["bare model family name", "Opus"],
	["vendor only", "Anthropic <support@anthropic.com>"],
	["GPT", "GPT-5 <bot@openai.com>"],
	["ChatGPT", "ChatGPT <chatgpt@example.com>"],
	["OpenAI vendor", "OpenAI <noreply@openai.com>"],
	["Codex", "Codex <codex@example.com>"],
	["Gemini", "Gemini 2.5 Pro <gemini@google.com>"],
	["Copilot", "Copilot <copilot@users.noreply.github.com>"],
	["Cursor agent", "Cursor Agent <cursoragent@cursor.com>"],
	["Devin", "Devin AI <devin@cognition.ai>"],
	["Aider", "aider (gpt-4o) <noreply@aider.chat>"],
	["Grok", "Grok <grok@x.ai>"],
	["DeepSeek", "DeepSeek-V3"],
	["Mistral", "Mistral Large <le-chat@mistral.ai>"],
	["Mixtral", "Mixtral 8x7B"],
	["Llama", "Llama 3 70B"],
	["Qwen", "Qwen3-Coder"],
	["Windsurf", "Windsurf Cascade"],
	["Cline", "Cline <cline@example.com>"],
	["generic AI word", "AI <ai@example.com>"],
	["generic LLM word", "an LLM"],
	["generic assistant word", "Coding Assistant <assistant@example.com>"],
	["lowercase model name", "claude"],
	["uppercase model name", "CLAUDE CODE"],
	["mixed case model name", "cLaUdE"],
];

describe("commit-msg hook: rejects model-named co-author trailers", () => {
	it.each(MODEL_TRAILERS)("rejects %s", (_label, value) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer(value)]));
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("not allowed in this repository");
		expect(result.stderr).toContain(value);
		expect(repo.commitCount()).toBe(1);
	});
});

const EMAIL_ONLY: [string, string][] = [
	["an anthropic.com address", "Build Bot <noreply@anthropic.com>"],
	["an openai.com address", "Helper <helper@openai.com>"],
	["an x.ai address", "Helper <helper@x.ai>"],
	["an uppercase vendor domain", "Helper <helper@ANTHROPIC.COM>"],
];

describe("commit-msg hook: rejects by vendor email even when the name looks human", () => {
	it.each(EMAIL_ONLY)("rejects %s", (_label, value) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer(value)]));
		expect(result.status).not.toBe(0);
		expect(repo.commitCount()).toBe(1);
	});
});

const KEY_VARIANTS: [string, string][] = [
	["canonical casing", TRAILER_KEY],
	["lower case", TRAILER_KEY.toLowerCase()],
	["upper case", TRAILER_KEY.toUpperCase()],
	["GitHub casing", "Co-authored-by"],
	["no hyphens", "Coauthoredby"],
	["only the first hyphen", "Co-authoredby"],
	["only the second hyphen", "Coauthored-by"],
];

describe("commit-msg hook: trailer keyword variants", () => {
	it.each(KEY_VARIANTS)("rejects %s", (_label, key) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer("Claude <noreply@anthropic.com>", key)]));
		expect(result.status).not.toBe(0);
		expect(repo.commitCount()).toBe(1);
	});
});

const SPACING_VARIANTS: [string, string][] = [
	["no space after the colon", `${TRAILER_KEY}:Claude`],
	["a space before the colon", `${TRAILER_KEY} : Claude`],
	["many spaces", `${TRAILER_KEY}:      Claude`],
	["a tab after the colon", `${TRAILER_KEY}:\tClaude`],
	["leading spaces", `    ${TRAILER_KEY}: Claude`],
	["a leading tab", `\t${TRAILER_KEY}: Claude`],
	["a quote marker", `> ${TRAILER_KEY}: Claude`],
	["a list bullet", `- ${TRAILER_KEY}: Claude`],
	["an asterisk bullet", `* ${TRAILER_KEY}: Claude`],
	["nested quote markers", `>> ${TRAILER_KEY}: Claude`],
];

describe("commit-msg hook: spacing and decoration", () => {
	it.each(SPACING_VARIANTS)("rejects %s", (_label, line) => {
		const repo = fresh();
		const result = commitFile(repo, message([line]));
		expect(result.status).not.toBe(0);
		expect(repo.commitCount()).toBe(1);
	});

	it("rejects CRLF line endings", () => {
		const repo = fresh();
		const text = message([trailer("Claude <noreply@anthropic.com>")]).replaceAll("\n", "\r\n");
		expect(commitFile(repo, text).status).not.toBe(0);
	});
});

describe("commit-msg hook: where the trailer sits in the message", () => {
	const AI = trailer("Claude <noreply@anthropic.com>");
	const HUMAN = trailer("Ada Lovelace <ada@example.com>");

	it("rejects an AI trailer after a human one", () => {
		const repo = fresh();
		expect(commitFile(repo, message([HUMAN, AI])).status).not.toBe(0);
	});

	it("rejects an AI trailer before a human one", () => {
		const repo = fresh();
		expect(commitFile(repo, message([AI, HUMAN])).status).not.toBe(0);
	});

	it("rejects two AI trailers and reports both", () => {
		const repo = fresh();
		const result = commitFile(repo, message([AI, trailer("GPT-5 <bot@openai.com>")]));
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("Claude");
		expect(result.stderr).toContain("GPT-5");
	});

	it("rejects a trailer in the middle of the body, not only in the footer", () => {
		const repo = fresh();
		const text = `${SUBJECT}\n\nFirst paragraph.\n${AI}\nSecond paragraph.\n`;
		expect(commitFile(repo, text).status).not.toBe(0);
	});

	it("rejects a trailer separated from the footer by blank lines", () => {
		const repo = fresh();
		const text = `${SUBJECT}\n\nBody.\n\nSigned-off-by: Ada <ada@example.com>\n\n\n${AI}\n`;
		expect(commitFile(repo, text).status).not.toBe(0);
	});

	it("rejects a trailer in a message without trailing newline", () => {
		const repo = fresh();
		expect(commitFile(repo, `${SUBJECT}\n\n${AI}`).status).not.toBe(0);
	});

	it("accepts a human trailer", () => {
		const repo = fresh();
		const result = commitFile(repo, message([HUMAN]));
		expect(result.status, result.stderr).toBe(0);
		expect(repo.commitCount()).toBe(2);
	});

	it("accepts several human trailers", () => {
		const repo = fresh();
		const text = message([HUMAN, trailer("Grace Hopper <grace@example.org>")]);
		expect(commitFile(repo, text).status).toBe(0);
	});
});

const HUMAN_VALUES: [string, string][] = [
	["a plain name and address", "Ada Lovelace <ada@example.com>"],
	["a GitHub noreply address", "octocat <583231+octocat@users.noreply.github.com>"],
	["a non-Latin name", "李雷 <lilei@example.cn>"],
	["an accented name", "Zoë Müller <zoe@example.de>"],
	["a name with an apostrophe", "Conan O'Brien <conan@example.com>"],
	["a name only", "Grace Hopper"],
	["a hyphenated name", "Jean-Luc Picard <jl@example.org>"],
];

describe("commit-msg hook: accepts people", () => {
	it.each(HUMAN_VALUES)("accepts %s", (_label, value) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer(value)]));
		expect(result.status, result.stderr).toBe(0);
	});
});

const HARMLESS_MESSAGES: [string, string][] = [
	["a subject that mentions a model", "docs: explain how Claude Code hooks are wired\n"],
	["a body that names the policy", `${SUBJECT}\n\nWe ban the ${TRAILER_KEY} trailer for models.\n`],
	["a Signed-off-by line", `${SUBJECT}\n\nSigned-off-by: Ada Lovelace <ada@example.com>\n`],
	[
		"a Reviewed-by line naming a person",
		`${SUBJECT}\n\nReviewed-by: Grace Hopper <grace@example.org>\n`,
	],
	["a trailer-like phrase with spaces", `${SUBJECT}\n\nCo authored by: Ada\n`],
	["a quoted trailer", `${SUBJECT}\n\n"${trailer("Ada <ada@example.com>")}"\n`],
	["an empty body", `${SUBJECT}\n`],
	["a long body", `${SUBJECT}\n\n${"Lorem ipsum dolor sit amet. ".repeat(200)}\n`],
	["a message with emoji", "feat: 🎉 launch\n"],
];

/**
 * Model names match as whole words, so a person whose name merely contains one (Claudette,
 * Bardwell, "assistant editor") is accepted, but a person whose name IS a model word is still
 * caught. That remaining direction is the safe one (a person can reword the trailer), and these
 * cases pin it so a change to the matcher is a conscious decision rather than an accident.
 */
const FALSE_POSITIVES: [string, string][] = [
	["a person called Devin", "Devin Carter <devin@example.com>"],
	["a person called Claude", "Claude Monet <claude@example.org>"],
	["a hyphenated name with an 'Ai' part", "Mara Ai-Lin <mara@example.org>"],
];

/** Names that contain a model word without being one: matching whole words lets them through. */
const WHOLE_WORD_PEOPLE: [string, string][] = [
	["a person called Claudette", "Claudette Colvin <claudette@example.org>"],
	["a surname containing 'bard'", "Anne Bardwell <anne@example.org>"],
	["a job title containing 'assistant'", "Pat Lee, assistant editor <pat@example.org>"],
];

describe("commit-msg hook: whole-word matching", () => {
	it.each(WHOLE_WORD_PEOPLE)("accepts %s", (_label, value) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer(value)]));
		expect(result.status, result.stderr).toBe(0);
	});
});

describe("commit-msg hook: known false positives (current behaviour)", () => {
	it.each(FALSE_POSITIVES)("still rejects %s", (_label, value) => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer(value)]));
		expect(result.status).not.toBe(0);
	});

	it("is fixed by dropping the name: the e-mail address alone is enough for a person", () => {
		const repo = fresh();
		const result = commitFile(repo, message([trailer("<devin@example.com>")]));
		// The address contains the word, so even this is caught; reword the trailer instead.
		expect(result.status).not.toBe(0);
		const reworded = commitFile(repo, message([trailer("D. Carter <dc@example.com>")]));
		expect(reworded.status, reworded.stderr).toBe(0);
	});
});

describe("commit-msg hook: accepts ordinary messages", () => {
	it.each(HARMLESS_MESSAGES)("accepts %s", (_label, text) => {
		const repo = fresh();
		const result = commitFile(repo, text);
		expect(result.status, result.stderr).toBe(0);
	});
});

describe("commit-msg hook: every way of supplying the message", () => {
	const AI = trailer("Claude <noreply@anthropic.com>");

	it("rejects -m with a real newline", () => {
		const repo = fresh();
		repo.stage();
		expect(repo.git("commit", "-m", `${SUBJECT}\n\n${AI}`).status).not.toBe(0);
	});

	it("rejects a trailer passed as a second -m paragraph", () => {
		const repo = fresh();
		repo.stage();
		expect(repo.git("commit", "-m", SUBJECT, "-m", AI).status).not.toBe(0);
	});

	it("rejects git's own --trailer flag", () => {
		const repo = fresh();
		repo.stage();
		const result = repo.git("commit", "-m", SUBJECT, "--trailer", AI);
		expect(result.status).not.toBe(0);
		expect(repo.commitCount()).toBe(1);
	});

	it("accepts git's --trailer flag with a person", () => {
		const repo = fresh();
		repo.stage();
		const human = trailer("Ada Lovelace <ada@example.com>");
		const result = repo.git("commit", "-m", SUBJECT, "--trailer", human);
		expect(result.status, result.stderr).toBe(0);
		expect(repo.headMessage()).toContain("Ada Lovelace");
	});

	it("rejects a commit made from a commit template", () => {
		const repo = fresh();
		repo.git("config", "commit.template", repo.messageFile(message([AI])));
		repo.stage();
		// GIT_EDITOR=true keeps the template as the message.
		const result = repo.git("commit");
		expect(result.status).not.toBe(0);
	});

	it("rejects --amend -m that adds a trailer", () => {
		const repo = fresh();
		expect(commitFile(repo, message()).status).toBe(0);
		const result = repo.git("commit", "--amend", "-m", `${SUBJECT}\n\n${AI}`);
		expect(result.status).not.toBe(0);
		expect(repo.headMessage()).not.toContain("Claude");
	});

	it("rejects --amend -F that adds a trailer", () => {
		const repo = fresh();
		expect(commitFile(repo, message()).status).toBe(0);
		const result = repo.git("commit", "--amend", "-F", repo.messageFile(message([AI])));
		expect(result.status).not.toBe(0);
	});

	it("accepts --amend --no-edit on a clean commit", () => {
		const repo = fresh();
		expect(commitFile(repo, message()).status).toBe(0);
		const result = repo.git("commit", "--amend", "--no-edit");
		expect(result.status, result.stderr).toBe(0);
	});

	it("accepts --amend -m with a person", () => {
		const repo = fresh();
		expect(commitFile(repo, message()).status).toBe(0);
		const human = trailer("Ada Lovelace <ada@example.com>");
		expect(repo.git("commit", "--amend", "-m", `${SUBJECT}\n\n${human}`).status).toBe(0);
	});

	it("rejects --allow-empty commits with a trailer too", () => {
		const repo = fresh();
		const result = repo.git("commit", "--allow-empty", "-m", `${SUBJECT}\n\n${AI}`);
		expect(result.status).not.toBe(0);
		expect(repo.commitCount()).toBe(1);
	});
});

function withFeatureBranch(): TempRepo {
	const repo = fresh();
	repo.git("checkout", "-q", "-b", "feature");
	repo.write("feature.ts", "export const feature = 1;\n");
	expect(repo.commitAll("feat: feature work").status).toBe(0);
	repo.git("checkout", "-q", "main");
	repo.write("main-only.ts", "export const main = 1;\n");
	expect(repo.commitAll("chore: main work").status).toBe(0);
	return repo;
}

describe("commit-msg hook: merges, squashes, reverts, cherry-picks", () => {
	const AI = trailer("Claude <noreply@anthropic.com>");

	it("rejects a merge commit message carrying an AI trailer", () => {
		const repo = withFeatureBranch();
		const result = repo.git("merge", "--no-ff", "-m", `Merge feature\n\n${AI}`, "feature");
		expect(result.status).not.toBe(0);
	});

	it("accepts a merge commit message with a person", () => {
		const repo = withFeatureBranch();
		const human = trailer("Ada Lovelace <ada@example.com>");
		const result = repo.git("merge", "--no-ff", "-m", `Merge feature\n\n${human}`, "feature");
		expect(result.status, result.stderr).toBe(0);
	});

	it("accepts a plain merge with the default message", () => {
		const repo = withFeatureBranch();
		const result = repo.git("merge", "--no-ff", "feature");
		expect(result.status, result.stderr).toBe(0);
	});

	it("rejects a squash commit whose combined message has an AI trailer", () => {
		const repo = withFeatureBranch();
		expect(repo.git("merge", "--squash", "feature").status).toBe(0);
		const squashed = `feat: feature (squashed)\n\n* feat: feature work\n\n${AI}\n`;
		const result = repo.git("commit", "-F", repo.messageFile(squashed));
		expect(result.status).not.toBe(0);
	});

	it("accepts a squash commit whose combined message has only people", () => {
		const repo = withFeatureBranch();
		expect(repo.git("merge", "--squash", "feature").status).toBe(0);
		const human = trailer("Grace Hopper <grace@example.org>");
		const result = repo.git(
			"commit",
			"-F",
			repo.messageFile(`feat: feature (squashed)\n\n${human}\n`),
		);
		expect(result.status, result.stderr).toBe(0);
	});

	it("accepts a revert and rejects re-writing it with an AI trailer", () => {
		const repo = fresh();
		expect(commitFile(repo, message()).status).toBe(0);
		const result = repo.git("revert", "--no-edit", "HEAD");
		expect(result.status, result.stderr).toBe(0);
		// Re-writing that revert message with --amend is gated like any other commit.
		const amended = repo.git("commit", "--amend", "-m", `Revert\n\n${AI}`);
		expect(amended.status).not.toBe(0);
	});
});

describe("commit-msg hook: defence in depth when the hook is bypassed", () => {
	const AI = trailer("Claude <noreply@anthropic.com>");
	const bypasses: [string, string[], Record<string, string>][] = [
		["--no-verify", ["--no-verify"], {}],
		["-n", ["-n"], {}],
		["VP_GIT_HOOKS=0", [], { VP_GIT_HOOKS: "0" }],
		["HUSKY=0", [], { HUSKY: "0" }],
	];

	it.each(bypasses)(
		"%s lets the commit in locally but the history scan fails",
		(_label, flags, env) => {
			const repo = fresh();
			repo.stage();
			const commit = run("git", ["commit", "-m", `${SUBJECT}\n\n${AI}`, ...flags], {
				cwd: repo.dir,
				env: gitEnv(env),
			});
			expect(commit.status).toBe(0);
			expect(repo.headMessage()).toContain("Claude");
			const range = scanRange(repo, "HEAD");
			expect(range.status).toBe(1);
			expect(range.stderr).toContain("commits with a banned co-author trailer");
		},
	);

	it("the range scan prints the short hash of the bad commit", () => {
		const repo = fresh();
		repo.stage();
		repo.git("commit", "-m", `${SUBJECT}\n\n${AI}`, "--no-verify");
		const head = repo.git("rev-parse", "--short=10", "HEAD").stdout.trim();
		expect(scanRange(repo, "HEAD").stderr).toContain(head);
	});

	it("the range scan passes once the history is rewritten", () => {
		const repo = fresh();
		repo.stage();
		repo.git("commit", "-m", `${SUBJECT}\n\n${AI}`, "--no-verify");
		expect(scanRange(repo, "HEAD").status).toBe(1);
		expect(repo.git("commit", "--amend", "-m", SUBJECT).status).toBe(0);
		const rewritten = scanRange(repo, "HEAD");
		expect(rewritten.status, rewritten.stderr).toBe(0);
		expect(rewritten.stdout).toContain("check:no-coauthor ok");
	});

	it("a range that only covers clean commits passes even if older history is dirty", () => {
		const repo = fresh();
		repo.stage();
		repo.git("commit", "-m", `${SUBJECT}\n\n${AI}`, "--no-verify");
		repo.stage();
		expect(repo.git("commit", "-m", "fix: clean follow-up").status).toBe(0);
		expect(scanRange(repo, "HEAD~1..HEAD").status).toBe(0);
		expect(scanRange(repo, "HEAD").status).toBe(1);
	});

	it("the history scan reports every offending commit", () => {
		const repo = fresh();
		for (const model of ["Claude", "GPT-5", "Gemini"]) {
			repo.stage();
			repo.git("commit", "-m", `${SUBJECT}\n\n${trailer(model)}`, "--no-verify");
		}
		const range = scanRange(repo, "HEAD");
		expect(range.status).toBe(1);
		for (const model of ["Claude", "GPT-5", "Gemini"]) {
			expect(range.stderr).toContain(model);
		}
	});
});

function scanRange(repo: TempRepo, revs: string) {
	return run("bun", [".agents/hooks/check-no-coauthor.ts", "--range", revs], {
		cwd: repo.dir,
		env: gitEnv(),
	});
}
