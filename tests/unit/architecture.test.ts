/**
 * Which part of the site may know which (AGENTS.md, "Architecture"). A feature is a folder with all
 * that makes it up, and what several of them share knows none of them.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

const FEATURES = "src/features/";
/** What is shared: whatever it needs of a feature belongs into that feature, or comes as a prop. */
const SHARED = ["src/ui/", "src/utils/", "src/inkstone/", "src/link/", "src/i18n/"];
/** The scripts that put the parts of a page together. The others there are shared as well. */
const WIRING = new Set(
	["lights", "motion", "parts", "visit"].map((name) => `src/scripts/${name}.ts`),
);

const all = readdirSync("src", { recursive: true, encoding: "utf8" }).map((file) =>
	path.posix.join("src", file),
);
const files = all.filter((file) => /(?<!\.d)\.(?:tsx?|astro)$/u.test(file));

/** At the start of a line, and not only for a type. */
const STATIC =
	/^(?:import (?!type )(?:[^;"']*?\bfrom )?|export (?!type )[^;"']*?\bfrom )["'](\.[^"']+)["']/gmu;
/** Anywhere: these are asked for later. */
const DYNAMIC = /\bimport\(\s*["'](\.[^"']+)["']/gu;

/** What a file imports of this site, as paths from the root and without an ending. */
const importsOf = (file: string, text = readFileSync(file, "utf8")): string[] =>
	[...text.matchAll(STATIC), ...text.matchAll(DYNAMIC)].map(([, to]) =>
		path.posix.join(path.posix.dirname(file), to),
	);

const featureOf = (file: string) =>
	file.startsWith(FEATURES) ? file.slice(FEATURES.length).split("/")[0] : undefined;

describe("what may know what", () => {
	it("reads imports of every kind, and leaves out what is only a type", () => {
		const text = `import a from "../ui/a";\nimport type { B } from "../b";\nimport {\n\tc,\n} from './c';\nconst d = () => import("../d");\nexport { e } from "./e";\nimport "./f.css";\nexport const g = "./g";\nconst h = import(\n\t"./h"\n);`;
		expect(importsOf("src/scripts/x.ts", text)).toStrictEqual([
			"src/ui/a",
			"src/scripts/c",
			"src/scripts/e",
			"src/scripts/f.css",
			"src/d",
			"src/scripts/h",
		]);
	});

	it("what is shared knows no feature", () => {
		const shared = files.filter(
			(file) =>
				SHARED.some((dir) => file.startsWith(dir)) ||
				(file.startsWith("src/scripts/") && !WIRING.has(file)),
		);
		expect(shared.length).toBeGreaterThan(30);
		const wrong = shared.flatMap((file) =>
			importsOf(file)
				.filter((to) => featureOf(to))
				.map((to) => `${file} -> ${to}`),
		);
		expect(wrong).toStrictEqual([]);
	});

	it("a feature knows no page, view or layout", () => {
		const wrong = files
			.filter((file) => featureOf(file))
			.flatMap((file) =>
				importsOf(file)
					.filter((to) => /^src\/(?:pages|views|layouts)\//u.test(to))
					.map((to) => `${file} -> ${to}`),
			);
		expect(wrong).toStrictEqual([]);
	});

	it("no two features need each other", () => {
		const needs = new Map<string, Set<string>>();
		for (const file of files) {
			const from = featureOf(file);
			for (const to of from ? importsOf(file).map(featureOf) : []) {
				if (from && to && to !== from) {
					needs.set(from, (needs.get(from) ?? new Set()).add(to));
				}
			}
		}
		/** The way back to where it began, if there is one. */
		const circle = (at: string, way: string[]): string[] | undefined =>
			way.includes(at)
				? [...way, at]
				: [...(needs.get(at) ?? [])].map((to) => circle(to, [...way, at])).find(Boolean);
		expect(needs.size).toBeGreaterThan(3);
		for (const feature of needs.keys()) {
			expect(circle(feature, [])?.join(" -> "), feature).toBeUndefined();
		}
	});

	it("base.astro links the stylesheet of every feature", () => {
		const linked = new Set(importsOf("src/layouts/Base.astro"));
		const sheets = all.filter((file) => /^src\/(?:features\/.*|ui\/\w+)\.css$/u.test(file));
		expect(sheets.length).toBeGreaterThan(5);
		expect(sheets.filter((sheet) => !linked.has(sheet))).toStrictEqual([]);
	});
});
