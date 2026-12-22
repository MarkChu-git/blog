/**
 * Runs the models in tests/model, and then shows that each of them can fail: a mistake is planted
 * in a copy of the code, and the model has to find it. `*.tla.ts` goes to tla-ts, which visits
 * every state there is within the bounds of the model; `*.tear.ts` goes to tear, which drives the
 * code itself through random journeys and shortens the ones that fail.
 *
 *     bun run test:models
 *     bun run test:models links     only the models with this in their name
 */
import {
	cpSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "..");
/** Journeys of a model for tear: enough for every bug it has found so far, many times over. */
const RUNS = "300";

interface Mistake {
	model: string;
	file: string;
	/** What is there, once, and what is put in its place. */
	right: string;
	wrong: string;
}

export const MISTAKES: Mistake[] = [
	{
		model: "way.tla.ts",
		file: "src/scripts/way.ts",
		right: "isAway: y >= TOP && y > from",
		wrong: "isAway: y > from",
	},
	{
		model: "hold.tla.ts",
		file: "src/scripts/wall/hold.ts",
		right: "to.time - from.time >= REST",
		wrong: "to.time - from.time > REST",
	},
	{
		model: "links.tla.ts",
		file: "plugins/blog-blocks/src/link/beats.ts",
		right: "mine.cover !== undefined && first.cover === undefined",
		wrong: "mine.cover !== undefined",
	},
	{
		model: "links.tear.ts",
		file: "plugins/blog-blocks/src/link/save.ts",
		right: "await ctx.media?.delete?.(link.cover.id);",
		wrong: "",
	},
	{
		model: "tray.tear.ts",
		file: "src/scripts/tray.ts",
		right: `"flight" in dataset && card.getAnimations().length === 0`,
		wrong: "false",
	},
	{
		model: "tray.tear.ts",
		file: "src/scripts/slide.ts",
		right: "isGoingBack = !opens ||",
		wrong: "isGoingBack =",
	},
	{
		model: "lens.tear.ts",
		file: "src/scripts/focus.ts",
		right: "rest(); // only stopped on its way, or a click",
		wrong: "",
	},
];

/** A failure of the model, not of the tool: a violation for tla-ts, a counterexample for tear. */
const FOUND = /Error: (?:Invariant|Action property) \w+ is violated|failed: assert:/u;
/** Tla-ts passes over what it cannot check, and still succeeds. */
const SKIPPED = /^tla-ts calls no .*$/mu;

async function run(model: string, root: string) {
	const file = path.join("tests/model", model);
	const [tool, ...args] = model.endsWith(".tla.ts")
		? ["tla", file, "-noGenerateSpecTE"]
		: ["tear", "test", file, "--runs", RUNS, "--schedule", "random"];
	const child = Bun.spawn([path.join(ROOT, "node_modules/.bin", tool), ...args], {
		cwd: root,
		stdout: "pipe",
		stderr: "pipe",
	});
	const [out, errors, code] = await Promise.all([
		new Response(child.stdout).text(),
		new Response(child.stderr).text(),
		child.exited,
	]);
	return { code, output: `${out}${errors}` };
}

async function check(model: string): Promise<string | null> {
	const { code, output } = await run(model, ROOT);
	const skipped = SKIPPED.exec(output)?.[0];
	return code === 0 && !skipped ? null : (skipped ?? output);
}

async function plant({ model, file, right, wrong }: Mistake): Promise<string | null> {
	const copy = mkdtempSync(path.join(tmpdir(), "models-"));
	try {
		for (const part of ["src", "plugins", "tests/model", "package.json", "tsconfig.json"]) {
			cpSync(path.join(ROOT, part), path.join(copy, part), { recursive: true });
		}
		symlinkSync(path.join(ROOT, "node_modules"), path.join(copy, "node_modules"));
		const target = path.join(copy, file);
		const code = readFileSync(target, "utf8");
		if (code.split(right).length !== 2) {
			return `${file} no longer has this once: ${right}`;
		}
		writeFileSync(target, code.replace(right, wrong));
		const { output } = await run(model, copy);
		return FOUND.test(output) ? null : `the mistake was not found\n${output}`;
	} finally {
		rmSync(copy, { recursive: true, force: true });
	}
}

if (import.meta.main) {
	const [only = ""] = process.argv.slice(2);
	const models = readdirSync(path.join(ROOT, "tests/model"))
		.filter((file) => /\.(?:tla|tear)\.ts$/u.test(file) && file.includes(only))
		.toSorted();
	const jobs = [
		...models.map((model) => ({ name: model, start: () => check(model) })),
		...MISTAKES.filter(({ model }) => models.includes(model)).map((mistake) => ({
			name: `${mistake.model} finds a mistake in ${mistake.file}`,
			start: () => plant(mistake),
		})),
	];
	let failures = models.length === 0 ? 1 : 0;
	const work = async () => {
		for (let job = jobs.shift(); job; job = jobs.shift()) {
			const problem = await job.start();
			console.log(problem === null ? `ok    ${job.name}` : `FAIL  ${job.name}\n${problem}`);
			failures += problem === null ? 0 : 1;
		}
	};
	const workers = Math.max(2, availableParallelism() - 1);
	await Promise.all(Array.from({ length: workers }, work));
	process.exitCode = failures > 0 ? 1 : 0;
}
