/**
 * Runs the models in tests/model, and then shows that each of them can fail: a mistake is planted
 * in a copy of the code, and the model has to find it. `*.tla.ts` goes to tla-ts, which visits
 * every state there is within the bounds of the model; `*.tear.ts` goes to tear, which drives the
 * code itself through random journeys and shortens the ones that fail. `*.dfy` goes to Dafny, which
 * proves its lemmas without any bounds. Dafny is not an npm package: without it these are left out,
 * with a warning, unless `MODELS_REQUIRE_DAFNY` is set, as in CI. To have it here:
 *
 *     dotnet tool install --global dafny --version 4.11.0 && pip install z3-solver==4.12.6.0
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
	{
		model: "turn.tla.ts",
		file: "payload/src/collections/turn.ts",
		right: "save.seen === last.number",
		wrong: "save.seen <= last.number",
	},
	{
		model: "turn.tla.ts",
		file: "payload/src/collections/turn.ts",
		right: "last.tab === save.tab ||",
		wrong: "",
	},
	{
		model: "turn.dfy",
		file: "tests/model/turn.dfy",
		right: "(seen == stored && last.isOld)",
		wrong: "seen == stored",
	},
	{
		model: "turn.tear.ts",
		file: "payload/src/collections/turn.ts",
		right: " WHERE number = ?2 - 1",
		wrong: "",
	},
	{
		model: "address.tear.ts",
		file: "payload/src/collections/address.ts",
		right: "crypto.randomUUID().slice(-12)",
		wrong: '"000000000001"',
	},
	{
		model: "address.tear.ts",
		file: "payload/src/collections/address.ts",
		right: "before?.isOut ||",
		wrong: "",
	},
];

/** A failure of the model, not of the tool: a violation, a counterexample or a proof that fails. */
const FOUND =
	/Error: (?:Invariant|Action property) \w+ is violated|failed: assert:|verified, [1-9]\d* errors?/u;
/** Tla-ts passes over what it cannot check, and still succeeds. */
const SKIPPED = /^tla-ts calls no .*$/mu;

const bin = (tool: string) => path.join(ROOT, "node_modules/.bin", tool);

function commandFor(model: string): string[] {
	const file = path.join("tests/model", model);
	if (model.endsWith(".dfy")) {
		const solver = Bun.which("z3") ?? "z3";
		return ["dafny", "verify", "--solver-path", solver, "--verification-time-limit", "60", file];
	}
	return model.endsWith(".tla.ts")
		? [bin("tla"), file, "-noGenerateSpecTE"]
		: [bin("tear"), "test", file, "--runs", RUNS, "--schedule", "random"];
}

async function run(model: string, root: string) {
	const child = Bun.spawn(commandFor(model), {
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
		for (const part of [
			"src",
			"plugins",
			"payload/src/collections",
			"tests/model",
			"package.json",
			"tsconfig.json",
		]) {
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
	const canProve = Boolean(Bun.which("dafny") && Bun.which("z3"));
	if (!canProve) {
		if (process.env.MODELS_REQUIRE_DAFNY) {
			throw new Error("Dafny or Z3 is not installed");
		}
		console.warn("skip  *.dfy: Dafny and Z3 are not installed (see scripts/models.ts)");
	}
	const models = readdirSync(path.join(ROOT, "tests/model"))
		.filter((file) => /\.(?:tla\.ts|tear\.ts|dfy)$/u.test(file) && file.includes(only))
		.filter((file) => canProve || !file.endsWith(".dfy"))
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
