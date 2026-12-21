import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vite-plus/test";

import { cloneTemplate, createTemplate, removeTemplate, type TempRepo } from "./helpers/repo";
import { trailer } from "./helpers/trailers";

let template = "";
const repos: TempRepo[] = [];

function fresh(): TempRepo {
	const repo = cloneTemplate(template);
	repos.push(repo);
	return repo;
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

describe("pre-commit hook: installation", () => {
	it("is installed by `vp config` with core.hooksPath inside the repository", () => {
		const repo = fresh();
		expect(repo.git("config", "core.hooksPath").stdout.trim()).toBe(".vite-hooks/_");
	});

	it("generates an executable shim for every git hook we rely on", () => {
		const repo = fresh();
		for (const hook of ["pre-commit", "commit-msg"]) {
			const mode = lstatSync(path.join(repo.dir, ".vite-hooks/_", hook)).mode;
			// eslint-disable-next-line no-bitwise
			expect(mode & 0o111, `${hook} shim must be executable`).not.toBe(0);
		}
	});

	it("keeps the hook bodies in .vite-hooks and wires both policy scripts", () => {
		const preCommit = readFileSync(path.join(fresh().dir, ".vite-hooks/pre-commit"), "utf8");
		expect(preCommit).toContain("check:no-js");
		expect(preCommit).toContain("check:no-coauthor");
		expect(preCommit).toContain("vp staged");
	});
});

const REJECTED_FILES = [
	"src/a.js",
	"src/a.mjs",
	"scripts/b.cjs",
	"src/c.jsx",
	"SRC/UPPER.JS",
	"deep/a/b/c/d/e.js",
	"with space.js",
	".hidden.js",
	"a.test.js",
	"vite.config.mjs",
	"eslint.config.cjs",
	"src/Component.JSX",
];

describe("pre-commit hook: rejects tracked JavaScript", () => {
	it.each(REJECTED_FILES)("rejects staging %s", (file) => {
		const repo = fresh();
		const before = repo.commitCount();
		repo.write(file, "export {};\n");
		const result = repo.commitAll("feat: add a file");
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("JavaScript files are not allowed");
		expect(result.stderr).toContain(file);
		expect(repo.commitCount()).toBe(before);
	});

	it("names every offending file, not just the first", () => {
		const repo = fresh();
		repo.write("one.js", "");
		repo.write("two.mjs", "");
		repo.write("fine.ts", "export {};\n");
		const result = repo.commitAll("feat: many");
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("one.js");
		expect(result.stderr).toContain("two.mjs");
		expect(result.stderr).not.toContain("fine.ts");
	});

	it("rejects a rename from .ts to .js", () => {
		const repo = fresh();
		repo.write("src/mod.ts", "export const a = 1;\n");
		expect(repo.commitAll("feat: add mod").status).toBe(0);
		expect(repo.git("mv", "src/mod.ts", "src/mod.js").status).toBe(0);
		const result = repo.git("commit", "-m", "refactor: rename");
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("src/mod.js");
	});

	it("keeps rejecting every later commit while a JS file is still tracked", () => {
		const repo = fresh();
		repo.write("legacy.js", "");
		// A commit made with --no-verify slips through the local hook ...
		expect(repo.commitAll("chore: sneak", "--no-verify").status).toBe(0);
		// ... but then blocks every unrelated commit until it is removed.
		repo.stage();
		const blocked = repo.git("commit", "-m", "feat: unrelated");
		expect(blocked.status).not.toBe(0);
		expect(blocked.stderr).toContain("legacy.js");
		expect(repo.git("rm", "-q", "legacy.js").status).toBe(0);
		expect(repo.git("commit", "-m", "chore: remove legacy").status).toBe(0);
	});
});

const ACCEPTED_FILES = [
	"src/a.ts",
	"src/a.tsx",
	"src/page.astro",
	"src/a.mts",
	"src/a.cts",
	"types/a.d.ts",
	"data.json",
	"notes.md",
	"config.jsonc",
	"bundle.js.map",
	"js",
	"foo.js/index.ts",
	"readme.ts.txt",
	"style.css",
	"seed/seed.json",
];

describe("pre-commit hook: accepts everything else", () => {
	it.each(ACCEPTED_FILES)("accepts staging %s", (file) => {
		const repo = fresh();
		repo.write(file, "export {};\n");
		const result = repo.commitAll("feat: add a file");
		expect(result.status, result.stderr).toBe(0);
		expect(repo.commitCount()).toBe(2);
	});

	it("ignores an untracked JavaScript file that is not staged", () => {
		const repo = fresh();
		repo.write("scratch.js", "");
		repo.stage();
		const result = repo.git("commit", "-m", "feat: only the ts");
		expect(result.status, result.stderr).toBe(0);
	});

	it("ignores gitignored JavaScript (generated output)", () => {
		const repo = fresh();
		repo.write(".gitignore", "node_modules/\n.vp-calls\nsrc/generated.js\n");
		repo.write("src/generated.js", "export {};\n");
		repo.write("src/real.ts", "export {};\n");
		const result = repo.commitAll("feat: ts only");
		expect(result.status, result.stderr).toBe(0);
		expect(repo.git("ls-files").stdout).not.toContain("generated.js");
	});
});

describe("pre-commit hook: order and the rest of the chain", () => {
	it("does not reach `vp staged` when the JavaScript check fails", () => {
		const repo = fresh();
		repo.write("x.js", "");
		repo.commitAll("feat: x");
		expect(repo.vpCalls()).toBe(0);
	});

	it("runs `vp staged` exactly once for a clean commit", () => {
		const repo = fresh();
		repo.write("x.ts", "export {};\n");
		expect(repo.commitAll("feat: x").status).toBe(0);
		expect(repo.vpCalls()).toBe(1);
		expect(readFileSync(path.join(repo.dir, ".vp-calls"), "utf8").trim()).toBe("staged");
	});

	it("runs the JavaScript check before the co-author tree scan", () => {
		const repo = fresh();
		repo.write("x.js", "");
		repo.write("notes.md", `${trailer("Claude <noreply@anthropic.com>")}\n`);
		const result = repo.commitAll("feat: both problems");
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("check:no-js");
		expect(result.stderr).not.toContain("check:no-coauthor");
	});

	it("blocks a staged file that carries a model-named co-author trailer", () => {
		const repo = fresh();
		repo.write("docs/notes.md", `Intro\n\n${trailer("Claude <noreply@anthropic.com>")}\n`);
		const result = repo.commitAll("docs: notes");
		expect(result.status).not.toBe(0);
		expect(result.stderr).toContain("docs/notes.md");
		expect(result.stderr).toContain("tracked files");
	});

	it("lets a human co-author trailer inside a tracked file through", () => {
		const repo = fresh();
		repo.write("docs/notes.md", `Intro\n\n${trailer("Ada Lovelace <ada@example.com>")}\n`);
		expect(repo.commitAll("docs: notes").status).toBe(0);
	});

	it("does not scan binary-looking extensions for trailers", () => {
		const repo = fresh();
		repo.write("assets/blob.png", `${trailer("Claude <noreply@anthropic.com>")}\n`);
		expect(repo.commitAll("chore: asset").status).toBe(0);
	});

	it("the trailer scan only inspects tracked files, not untracked ones", () => {
		const repo = fresh();
		repo.write("untracked.md", `${trailer("Claude <noreply@anthropic.com>")}\n`);
		repo.stage();
		expect(repo.git("commit", "-m", "feat: staged only").status).toBe(0);
	});
});
