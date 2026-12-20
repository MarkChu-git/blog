import {
	chmodSync,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { fromRoot } from "./paths";
import { cleanEnv, run, type RunResult } from "./spawn";

const SCRIPTS_USED_BY_HOOKS = ["check:no-js", "check:no-coauthor"] as const;

/** Environment that makes git ignore every user/system config (signing, templates, hooksPath...). */
export function gitEnv(extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
	return cleanEnv({
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_TERMINAL_PROMPT: "0",
		GIT_AUTHOR_NAME: "Ada Lovelace",
		GIT_AUTHOR_EMAIL: "ada@example.com",
		GIT_COMMITTER_NAME: "Ada Lovelace",
		GIT_COMMITTER_EMAIL: "ada@example.com",
		GIT_EDITOR: "true",
		GIT_MERGE_AUTOEDIT: "no",
		LC_ALL: "C",
		...extra,
	});
}

export interface TempRepo {
	dir: string;
	/** Run `git <args>` in the repo. */
	git: (...args: string[]) => RunResult;
	/** Write (and create parents of) a file relative to the repo root. */
	write: (file: string, content: string) => void;
	/** `git add -A` then `git commit -m <message>`. */
	commitAll: (message: string, ...extra: string[]) => RunResult;
	/** Write `content` to a message file outside the work tree and return its path (for `-F`). */
	messageFile: (content: string) => string;
	/** Stage a brand-new TypeScript file so there is something to commit. */
	stage: () => void;
	/** Number of commits reachable from HEAD (0 on an unborn branch). */
	commitCount: () => number;
	/** Full message of HEAD. */
	headMessage: () => string;
	/** How many times the stubbed `vp` was invoked by the hooks. */
	vpCalls: () => number;
	remove: () => void;
}

/** Write a file, creating parent directories. */
export function writeFile(dir: string, file: string, content: string): void {
	const full = path.join(dir, file);
	mkdirSync(path.dirname(full), { recursive: true });
	writeFileSync(full, content);
}

function buildApi(dir: string): TempRepo {
	const git = (...args: string[]): RunResult => run("git", args, { cwd: dir, env: gitEnv() });
	let counter = 0;
	const messages = `${dir}-messages`;
	return {
		dir,
		git,
		messageFile(content) {
			mkdirSync(messages, { recursive: true });
			counter += 1;
			const file = path.join(messages, `msg-${counter}.txt`);
			writeFileSync(file, content);
			return file;
		},
		stage() {
			counter += 1;
			const file = `src/change-${counter}.ts`;
			writeFile(dir, file, `export const change${counter} = ${counter};\n`);
			git("add", file);
		},
		write: (file, content) => {
			writeFile(dir, file, content);
		},
		commitAll(message, ...extra) {
			git("add", "-A");
			return git("commit", "-m", message, ...extra);
		},
		commitCount() {
			const result = git("rev-list", "--count", "HEAD");
			return result.status === 0 ? Number(result.stdout.trim()) : 0;
		},
		headMessage: () => git("log", "-1", "--format=%B").stdout,
		vpCalls() {
			const marker = path.join(dir, ".vp-calls");
			if (!existsSync(marker)) {
				return 0;
			}
			const result = run("wc", ["-l", marker]);
			return Number(result.stdout.trim().split(/\s+/u)[0]);
		},
		remove() {
			rmSync(dir, { recursive: true, force: true });
			rmSync(messages, { recursive: true, force: true });
		},
	};
}

/**
 * Build a pristine repository once with the repository's real hooks installed through the real `vp
 * config` (so `core.hooksPath` and the hook shims are exactly what `bun install` produces). The
 * `vp` binary the hooks call is a stub that records its invocations, so `vp staged` itself
 * (formatting/linting) is not part of what these tests exercise.
 */
export function createTemplate(): string {
	const dir = mkdtempSync(path.join(tmpdir(), "tooling-template-"));
	const realPackage = JSON.parse(run("cat", [fromRoot("package.json")]).stdout) as {
		scripts: Record<string, string>;
	};
	const scripts: Record<string, string> = {};
	for (const name of SCRIPTS_USED_BY_HOOKS) {
		scripts[name] = realPackage.scripts[name];
	}
	scripts.prepare = "vp config";
	writeFile(
		dir,
		"package.json",
		`${JSON.stringify({ name: "fixture", private: true, type: "module", scripts }, null, "\t")}\n`,
	);
	writeFile(dir, ".gitignore", "node_modules/\n.vp-calls\n");

	for (const hook of ["check-no-js.ts", "check-no-coauthor.ts"]) {
		cpSync(fromRoot(".agents/hooks", hook), path.join(dir, ".agents/hooks", hook));
	}
	for (const hook of ["pre-commit", "commit-msg"]) {
		cpSync(fromRoot(".vite-hooks", hook), path.join(dir, ".vite-hooks", hook));
	}
	// The shims put <repo>/node_modules/.bin on PATH; a stub `vp` lives there.
	const stub = path.join(dir, "node_modules/.bin/vp");
	writeFile(
		dir,
		"node_modules/.bin/vp",
		'#!/bin/sh\necho "$@" >> "$(git rev-parse --show-toplevel)/.vp-calls"\nexit 0\n',
	);
	chmodSync(stub, 0o755);

	const git = (...args: string[]): RunResult => run("git", args, { cwd: dir, env: gitEnv() });
	git("init", "-q", "-b", "main");
	git("config", "user.name", "Ada Lovelace");
	git("config", "user.email", "ada@example.com");
	git("config", "commit.gpgsign", "false");
	git("config", "core.autocrlf", "false");
	writeFile(dir, "README.md", "# fixture\n");
	git("add", "-A");
	git("commit", "-q", "-m", "chore: init");

	// Real `vp config`: installs the hook shims and sets core.hooksPath. It needs the real binary.
	const vp = run(fromRoot("node_modules/.bin/vp"), ["config"], { cwd: dir, env: gitEnv() });
	if (vp.status !== 0) {
		throw new Error(`vp config failed in the template repo:\n${vp.stdout}\n${vp.stderr}`);
	}
	return dir;
}

/** A fresh copy of the template repository (cheap: a directory copy). */
export function cloneTemplate(template: string): TempRepo {
	const dir = mkdtempSync(path.join(tmpdir(), "tooling-repo-"));
	cpSync(template, dir, { recursive: true });
	return buildApi(dir);
}

/** Remove a template directory. */
export function removeTemplate(template: string): void {
	rmSync(template, { recursive: true, force: true });
}
