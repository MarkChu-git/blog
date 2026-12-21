/* oxlint-disable vitest/prefer-strict-boolean-matchers -- it contradicts vitest/prefer-to-be-truthy, which flags `.toBe(true)` */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import config from "../../vite.config";

/** Every file under `dir` whose name ends with one of `exts`. */
function walk(dir: string, exts: string[]): string[] {
	return readdirSync(dir).flatMap((name) => {
		const full = path.join(dir, name);
		if (statSync(full).isDirectory()) {
			return walk(full, exts);
		}
		return exts.some((e) => name.endsWith(e)) ? [full] : [];
	});
}

const pages = walk("src/pages", [".astro", ".ts"]);
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };

describe("vite.config.ts", () => {
	const lint = config.lint as {
		categories: Record<string, string>;
		plugins: string[];
		options: { typeAware: boolean };
		rules: Record<string, string>;
	};

	it("enables every oxlint category as an error", () => {
		expect(Object.keys(lint.categories).toSorted()).toStrictEqual([
			"correctness",
			"nursery",
			"pedantic",
			"perf",
			"restriction",
			"style",
			"suspicious",
		]);
		for (const [name, level] of Object.entries(lint.categories)) {
			expect(level, `[${name}]`).toBe("error");
		}
	});

	it("enables the plugins the codebase relies on", () => {
		for (const plugin of ["typescript", "react", "jsx-a11y", "import", "unicorn", "vitest"]) {
			expect(lint.plugins, `[${plugin}]`).toContain(plugin);
		}
	});

	it("runs type-aware lint and requires vite-plus imports", () => {
		expect(lint.options.typeAware).toBeTruthy();
		expect(lint.rules["vite-plus/prefer-vite-plus-imports"]).toBe("error");
	});

	it("formats with tabs and sorted imports", () => {
		expect(config.fmt).toMatchObject({ useTabs: true, sortImports: true, printWidth: 100 });
	});

	it("splits tests into node, jsdom, Astro Container, workerd, plugin, schema, property, bench and tooling projects", () => {
		const projects = (config.test as { projects: ({ test: Record<string, unknown> } | string)[] })
			.projects;
		const inline = projects.filter(
			(p): p is { test: Record<string, unknown> } => typeof p !== "string",
		);
		const byName = Object.fromEntries(inline.map((p) => [p.test.name as string, p.test]));
		expect(Object.keys(byName).toSorted()).toStrictEqual([
			"bench",
			"component",
			"plugin",
			"property",
			"schema",
			"tooling",
			"unit",
		]);
		// The Astro Container and workerd projects live in their own config files.
		expect(projects.filter((p) => typeof p === "string")).toStrictEqual([
			"tests/astro/vite.config.ts",
			"tests/worker/vite.config.ts",
		]);
		expect(byName.unit).toMatchObject({
			include: ["tests/unit/**/*.test.ts"],
			environment: "node",
		});
		expect(byName.component).toMatchObject({ environment: "jsdom" });
		expect(byName.property).toMatchObject({ environment: "node" });
		// The tooling tests spawn git, semgrep, bun and actionlint, so they get their own project
		// with long timeouts instead of widening the include or timeouts of every other project.
		expect(byName.tooling).toMatchObject({
			include: ["tests/tooling/**/*.test.ts"],
			environment: "node",
			testTimeout: 60_000,
			hookTimeout: 60_000,
		});
		for (const name of Object.keys(byName).filter((n) => n !== "tooling")) {
			expect(byName[name].testTimeout, name).toBeUndefined();
		}
	});

	it("never ignores the sources it is supposed to lint", () => {
		const ignored = (config.lint as { ignorePatterns: string[] }).ignorePatterns;
		for (const dir of ["src/pages", "src/utils", "tests", ".agents"]) {
			expect(
				ignored.some((p) => p.startsWith(dir)),
				`[${dir}]`,
			).toBeFalsy();
		}
	});
});

describe("package.json scripts", () => {
	it("runs unit tests and lint through Vite+", () => {
		expect(pkg.scripts.test).toBe("vp test run");
		expect(pkg.scripts.lint).toBe("vp check");
	});

	it("runs the policy checks and tests in the ci script", () => {
		for (const step of [
			"check:no-js",
			"check:no-coauthor",
			"vp check",
			"typecheck",
			"test",
			"build",
		]) {
			expect(pkg.scripts.ci, `[${step}]`).toContain(step);
		}
	});
});

describe("site conventions (AGENTS.md rules)", () => {
	it("renders on the server", () => {
		expect(readFileSync("astro.config.ts", "utf8")).toMatch(/output:\s*"server"/u);
	});

	it("never uses getStaticPaths for CMS pages", () => {
		for (const file of pages) {
			expect(readFileSync(file, "utf8"), `[${file}]`).not.toContain("getStaticPaths");
		}
	});

	it("sets the cache hint on every page that queries content", () => {
		const queries = /getEmDashCollection|getEmDashEntry|getEntryTerms|getTerm\b/u;
		const querying = pages.filter(
			(f) => f.endsWith(".astro") && queries.test(readFileSync(f, "utf8")),
		);
		expect(querying.length).toBeGreaterThan(5);
		for (const file of querying) {
			expect(readFileSync(file, "utf8"), `[${file}]`).toContain("Astro.cache.set");
		}
	});

	it("keeps taxonomy names singular in queries, matching the seed", () => {
		for (const file of pages.filter((f) => f.endsWith(".astro"))) {
			expect(readFileSync(file, "utf8"), `[${file}]`).not.toMatch(/["'](?:categories|tags)["']/u);
		}
	});
});

describe("agent hook wiring", () => {
	const settings = JSON.parse(readFileSync(".claude/settings.json", "utf8")) as {
		hooks: { PreToolUse: { matcher: string; hooks: { command: string }[] }[] };
	};
	const commands = settings.hooks.PreToolUse.flatMap((h) => h.hooks.map((x) => x.command));
	const byScript = (name: string) =>
		settings.hooks.PreToolUse.find((h) => h.hooks.some((x) => x.command.includes(name)));

	it("wires both policy hooks into PreToolUse", () => {
		expect(commands.some((c) => c.includes("check-no-js.ts"))).toBeTruthy();
		expect(commands.some((c) => c.includes("check-no-coauthor.ts"))).toBeTruthy();
	});

	it("points every hook command at a script that exists", () => {
		for (const command of commands) {
			const script = /\.agents\/hooks\/[\w-]+\.ts/u.exec(command)?.[0] ?? "";
			expect(existsSync(script), `[${command}]`).toBeTruthy();
		}
	});

	it("guards file writes with the no-JS hook and shell commands with the co-author hook", () => {
		expect(byScript("check-no-js.ts")?.matcher).toContain("Write");
		expect(byScript("check-no-coauthor.ts")?.matcher).toContain("Bash");
	});
});
