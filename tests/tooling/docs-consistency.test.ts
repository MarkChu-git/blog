import { existsSync, lstatSync, readFileSync, readlinkSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { fromRoot } from "./helpers/paths";
import { PKG } from "./helpers/pkg";
import { run } from "./helpers/spawn";
import { loadWorkflows } from "./helpers/workflows";

const TRACKED = run("git", ["ls-files"], { cwd: fromRoot() }).stdout.split("\n").filter(Boolean);
/** The rules for agents: one for everything, and one for each part that has its own. */
const AGENT_FILES = TRACKED.filter((file) => path.basename(file) === "AGENTS.md");
/** What is in `demo/` are texts for the site and not documentation of it. */
const MARKDOWN = TRACKED.filter(
	(file) =>
		file.endsWith(".md") && (!/^(?:src|demo)\//u.test(file) || path.basename(file) === "AGENTS.md"),
);
const AGENTS = readFileSync(fromRoot("AGENTS.md"), "utf8");
const SCRIPTS = Object.keys(PKG.scripts);

function read(file: string): string {
	return readFileSync(fromRoot(file), "utf8");
}

/** Rows of the first column of every markdown table, without backticks. */
function firstColumn(text: string): string[] {
	return text
		.split("\n")
		.filter((line) => /^\|\s*`/u.test(line))
		.map((line) => line.split("|")[1].trim());
}

describe("documentation entry points", () => {
	it.each(AGENT_FILES.map((file) => [file] as const))(
		"has a CLAUDE.md beside %s that is a symlink to it, so every agent reads the same rules",
		(file) => {
			const link = fromRoot(path.dirname(file), "CLAUDE.md");
			expect(lstatSync(link).isSymbolicLink()).toBe(true);
			expect(readlinkSync(link)).toBe("AGENTS.md");
		},
	);

	it("names in the root AGENTS.md every other one, and none that is not there", () => {
		const index = AGENTS.split("## Where the rest is")[1]?.split("\n## ")[0] ?? "";
		const named = [...index.matchAll(/`([^`]+\/AGENTS\.md)`/gu)].map((m) => m[1]);
		const others = AGENT_FILES.filter((file) => file !== "AGENTS.md");
		expect(named.toSorted()).toStrictEqual(others.toSorted());
	});

	it("has the standard project documents", () => {
		for (const file of [
			"README.md",
			".github/CONTRIBUTING.md",
			"AGENTS.md",
			".github/pull_request_template.md",
		]) {
			expect(TRACKED, file).toContain(file);
		}
	});

	it("documents the commands a newcomer needs", () => {
		for (const command of [
			"bun run dev",
			"bun run build",
			"bun run test",
			"bun run ci",
			"bun run demo",
		]) {
			expect(AGENTS, command).toContain(command);
		}
	});
});

describe("the AGENTS.md key files table", () => {
	const rows = firstColumn(AGENTS.split("## Key Files")[1]?.split("\n## ")[0] ?? "");

	it("lists the files an agent must know", () => {
		expect(rows.length).toBeGreaterThanOrEqual(10);
	});

	it.each(rows.map((row) => [row.replaceAll("`", "")] as const))("%s exists", (file) => {
		expect(existsSync(fromRoot(file))).toBe(true);
	});
});

function pageFile(route: string): string | undefined {
	const base = route === "/" ? "index" : route.slice(1);
	return [`${base}.astro`, `${base}/index.astro`, `${base}.ts`, `${base}.tsx`]
		.map((candidate) => `src/pages/${candidate}`)
		.find((candidate) => existsSync(fromRoot(candidate)));
}

describe("the AGENTS.md page table", () => {
	const section = AGENTS.split("| Home ")[1]?.split("\n\n")[0] ?? "";
	const routes = section
		.split("\n")
		.flatMap((line) => [...line.matchAll(/`(\/[^`]*)`/gu)].map((m) => m[1]))
		.filter((route) => !route.includes(" "));

	it("lists a real set of routes", () => {
		expect(routes).toStrictEqual(
			expect.arrayContaining(["/", "/posts", "/posts/[slug]", "/search", "/rss.xml", "/archive"]),
		);
	});

	it.each(routes.map((route) => [route] as const))("route %s has a page file", (route) => {
		expect(pageFile(route), route).toBeDefined();
	});

	it("documents every page file that exists", () => {
		const pages = TRACKED.filter(
			(file) => file.startsWith("src/pages/") && file !== "src/pages/404.astro",
		);
		const undocumented = pages.filter((file) => {
			const route = `/${file
				.replace("src/pages/", "")
				.replace(/\/index\.astro$/u, "")
				.replace(/\.(?:astro|tsx?)$/u, "")}`;
			const normal = route === "/index" ? "/" : route;
			return !routes.includes(normal);
		});
		expect(undocumented).toStrictEqual([]);
	});
});

describe("the CI table in .github/AGENTS.md", () => {
	const workflows = loadWorkflows();
	const rows = firstColumn(read(".github/AGENTS.md").split("| Workflow / job")[1] ?? "");

	it("documents every workflow file", () => {
		for (const wf of workflows) {
			expect(
				rows.some((row) => row.includes(wf.file)),
				wf.file,
			).toBe(true);
		}
	});

	it("documents every job of ci.yml", () => {
		const ci = workflows.find((wf) => wf.file === "ci.yml");
		for (const id of Object.keys(ci?.jobs ?? {})) {
			expect(
				rows.some((row) => row.includes(`\`${id}\``)),
				id,
			).toBe(true);
		}
	});

	it("documents only jobs and files that exist", () => {
		const ci = workflows.find((wf) => wf.file === "ci.yml");
		const jobs = Object.keys(ci?.jobs ?? {});
		const files = new Set(workflows.map((wf) => wf.file));
		const missing = rows.flatMap((row) => {
			const [file, job] = [...row.matchAll(/`([^`]+)`/gu)].map((m) => m[1]);
			if (!file.endsWith(".yml")) {
				return existsSync(fromRoot(file)) ? [] : [row];
			}
			const known = files.has(file) && (file !== "ci.yml" || jobs.includes(job));
			return known ? [] : [row];
		});
		expect(missing).toStrictEqual([]);
	});
});

describe("commands mentioned in markdown", () => {
	const mentioned = MARKDOWN.flatMap((file) =>
		[...read(file).matchAll(/\bbun run ([a-z][\w:-]*)/gu)].map((m) => ({ file, script: m[1] })),
	);

	it("finds commands to check", () => {
		expect(mentioned.length).toBeGreaterThan(15);
	});

	it("every `bun run <script>` is a script in package.json", () => {
		const unknown = mentioned
			.filter((m) => !SCRIPTS.includes(m.script))
			.map((m) => `${m.file}: ${m.script}`);
		expect(unknown).toStrictEqual([]);
	});

	it("every npm script that a human is expected to run is mentioned somewhere", () => {
		const text = MARKDOWN.map((file) => read(file)).join("\n");
		for (const script of ["dev", "build", "test", "test:e2e", "knip", "typecheck", "demo", "ci"]) {
			expect(text, script).toContain(script);
		}
	});
});

const exists = ({ file, target }: { file: string; target: string }): boolean => {
	const directory = fromRoot(path.dirname(file));
	return existsSync(path.resolve(directory, target));
};

describe("links in markdown", () => {
	const links = MARKDOWN.flatMap((file) =>
		[...read(file).matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/gu)]
			.map((m) => m[1])
			.filter((target) => !/^[a-z]+:/u.test(target) && !/^(?:url|path|link)$/u.test(target))
			.map((target) => ({ file, target })),
	);

	it("every relative link points at a file that exists", () => {
		const broken = links.filter((link) => !exists(link)).map((l) => `${l.file} -> ${l.target}`);
		expect(broken).toStrictEqual([]);
	});
});

describe("commit conventions", () => {
	const template = read(".github/.gitmessage");
	const CONVENTIONAL = new Set([
		"feat",
		"fix",
		"docs",
		"style",
		"refactor",
		"perf",
		"test",
		"build",
		"ci",
		"chore",
		"revert",
	]);

	it("lists only Conventional Commit types in the commit template", () => {
		const line = template.split("\n").find((l) => l.includes("Types:")) ?? "";
		const types = line
			.split("Types:")[1]
			.split(",")
			.map((t) => t.trim());
		expect(types.length).toBeGreaterThan(5);
		for (const type of types) {
			expect(CONVENTIONAL.has(type), type).toBe(true);
		}
	});

	it("the commit template carries no co-author line, model name or trailer", () => {
		expect(template.toLowerCase()).not.toContain("co-authored-by");
		expect(template.toLowerCase()).not.toMatch(/claude|anthropic|copilot|gemini|codex|openai/u);
	});

	it("the pull request template carries no model attribution", () => {
		// Attribution means a generated-with line, a robot emoji sign-off, a co-author trailer or a
		// vendor address. Naming the review tool in the sign-off checklist is not attribution.
		const text = read(".github/pull_request_template.md").toLowerCase();
		expect(text).not.toMatch(/generated with|🤖|co-authored|@anthropic\.com|claude\.ai\/code/u);
	});

	it("cONTRIBUTING.md tells contributors how to enable the template", () => {
		expect(read(".github/CONTRIBUTING.md")).toContain(
			"git config commit.template .github/.gitmessage",
		);
	});

	it("the PR-title workflow comment points at the document that defines the convention", () => {
		expect(read(".github/workflows/pr-title.yml")).toContain(".github/CONTRIBUTING.md");
		expect(read(".github/CONTRIBUTING.md")).toMatch(/Conventional Commits/u);
	});
});
