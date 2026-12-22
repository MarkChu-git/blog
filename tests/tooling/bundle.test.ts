import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeAll, describe, expect, it } from "vite-plus/test";

import {
	astroAssets,
	type Asset,
	attributes,
	type Budget,
	checkDevCode,
	checkGraphCoversRoute,
	checkRoute,
	checkSiteBudgets,
	checkSourceMaps,
	closure,
	extractReferences,
	filesForStem,
	findAstroDir,
	islandComponents,
	islandRoots,
	measureRoute,
	parseImports,
	readAssets,
	RULES,
	styleStems,
	sumGzip,
	withHeadroom,
} from "../../scripts/check-bundle";
import {
	CHECK_BUNDLE,
	createFakeProject,
	type FakeProject,
	noise,
	TINY_BUDGET,
} from "./helpers/fakebuild";
import { fromRoot } from "./helpers/paths";
import { compile } from "./helpers/regex";
import { cleanEnv, run } from "./helpers/spawn";

const readText = (dir: string, file: string) => readFileSync(path.join(dir, file), "utf8");

const projects: FakeProject[] = [];
function project(budget?: unknown): FakeProject {
	const p = createFakeProject(budget);
	projects.push(p);
	return p;
}

afterEach(() => {
	for (const p of projects.splice(0)) {
		p.remove();
	}
});

const BUDGET = JSON.parse(readFileSync(fromRoot("config/bundle-budget.json"), "utf8")) as Budget & {
	_doc: string;
};

describe("parseImports", () => {
	it("reads static imports from minified output", () => {
		expect(
			parseImports('import{a as b}from"./x.AAAA.js";import c from"./y.BBBB.js";').static.toSorted(),
		).toStrictEqual(["x.AAAA.js", "y.BBBB.js"]);
	});

	it("reads side-effect imports", () => {
		expect(parseImports('import"./side.js";').static).toStrictEqual(["side.js"]);
	});

	it("reads re-exports", () => {
		expect(
			parseImports('export*from"./all.js";export{a}from"./some.js";').static.toSorted(),
		).toStrictEqual(["all.js", "some.js"]);
	});

	it("reads CSS imports", () => {
		expect(parseImports('import"./theme.css";').static).toStrictEqual(["theme.css"]);
	});

	it("separates dynamic imports from static ones", () => {
		const parsed = parseImports('import("./lazy.js");import{a}from"./eager.js";');
		expect(parsed.static).toStrictEqual(["eager.js"]);
		expect(parsed.dynamic).toStrictEqual(["lazy.js"]);
	});

	it("reads dynamic imports the minifier wrote with backticks", () => {
		expect(parseImports("import(`./lazy.js`)").dynamic).toStrictEqual(["lazy.js"]);
	});

	it("treats a file that is only imported dynamically as lazy, even when named twice", () => {
		const parsed = parseImports('const a=()=>import("./only.js");const b=()=>import("./only.js");');
		expect(parsed.static).toStrictEqual([]);
		expect(parsed.dynamic).toStrictEqual(["only.js"]);
	});

	it("ignores bare package imports and parent-directory imports", () => {
		const parsed = parseImports(
			'import React from"react";import x from"../up.js";import y from"/abs.js";',
		);
		expect(parsed.static).toStrictEqual([]);
	});

	it("handles single quotes and spacing", () => {
		expect(parseImports("import   { a }   from   './spaced.js' ;").static).toStrictEqual([
			"spaced.js",
		]);
	});

	it("deduplicates repeated imports", () => {
		expect(parseImports('import"./a.js";import"./a.js";').static).toStrictEqual(["a.js"]);
	});

	it("returns nothing for code with no imports", () => {
		expect(parseImports("export const a = 1;")).toStrictEqual({ static: [], dynamic: [] });
	});
});

describe("readAssets and findAstroDir", () => {
	it("finds the _astro directory of the first worker that has one", () => {
		const p = project();
		expect(findAstroDir(p.root)).toBe(p.astro);
	});

	it("returns null when there is no build", () => {
		const missing = path.join(tmpdir(), "definitely-not-a-project-dir");
		expect(findAstroDir(missing)).toBeNull();
	});

	it("ignores worker bundles that have no assets directory", () => {
		const p = project();
		p.write(".cloudflare/output/v1/workers/prerender/bundle/_astro/x.js", "");
		expect(findAstroDir(p.root)).toBe(p.astro);
	});

	it("classifies files by extension", () => {
		const p = project();
		p.asset("fonts/body.woff2", "font");
		p.asset("a.js.map", "{}");
		p.asset("note.txt", "x");
		const assets = readAssets(p.astro);
		expect(assets.get("client.aaaa1111.js")?.kind).toBe("js");
		expect(assets.get("Base.dddd4444.css")?.kind).toBe("css");
		expect(assets.get("fonts/body.woff2")?.kind).toBe("font");
		expect(assets.get("a.js.map")?.kind).toBe("map");
		expect(assets.get("note.txt")?.kind).toBe("other");
	});

	it("compresses text assets but reports fonts at their raw size", () => {
		const p = project();
		p.asset("big.js", "const a = 1;\n".repeat(2000));
		p.asset("fonts/f.woff2", noise(3000));
		const assets = readAssets(p.astro);
		const big = assets.get("big.js");
		expect(big?.gzip).toBeLessThan((big?.raw ?? 0) / 10);
		expect(assets.get("fonts/f.woff2")?.gzip).toBe(assets.get("fonts/f.woff2")?.raw);
	});

	it("walks nested directories", () => {
		const p = project();
		p.asset("fonts/sub/deep.woff2", "x");
		expect([...readAssets(p.astro).keys()]).toContain(path.join("fonts", "sub", "deep.woff2"));
	});
});

describe("closure", () => {
	it("follows static imports transitively", () => {
		const p = project();
		p.asset("a.js", 'import"./b.js";');
		p.asset("b.js", 'import"./c.js";');
		p.asset("c.js", "export {};");
		const result = closure(p.astro, ["a.js"], readAssets(p.astro));
		expect(result.graph).toStrictEqual(["a.js", "b.js", "c.js"]);
		expect(result.lazy).toStrictEqual([]);
	});

	it("survives import cycles", () => {
		const p = project();
		p.asset("a.js", 'import"./b.js";');
		p.asset("b.js", 'import"./a.js";');
		expect(closure(p.astro, ["a.js"], readAssets(p.astro)).graph).toStrictEqual(["a.js", "b.js"]);
	});

	it("reports dynamic imports as lazy, not as part of the initial graph", () => {
		const p = project();
		p.asset("a.js", 'import("./later.js");');
		p.asset("later.js", "export {};");
		const result = closure(p.astro, ["a.js"], readAssets(p.astro));
		expect(result.graph).toStrictEqual(["a.js"]);
		expect(result.lazy).toStrictEqual(["later.js"]);
	});

	it("does not call a file lazy when something else imports it eagerly", () => {
		const p = project();
		p.asset("a.js", 'import("./shared.js");import"./b.js";');
		p.asset("b.js", 'import"./shared.js";');
		p.asset("shared.js", "export {};");
		const result = closure(p.astro, ["a.js"], readAssets(p.astro));
		expect(result.graph).toContain("shared.js");
		expect(result.lazy).toStrictEqual([]);
	});

	it("ignores imports of files that are not in the build", () => {
		const p = project();
		p.asset("a.js", 'import"./ghost.js";');
		expect(closure(p.astro, ["a.js"], readAssets(p.astro)).graph).toStrictEqual(["a.js"]);
	});

	it("ignores roots that are not in the build", () => {
		const p = project();
		expect(closure(p.astro, ["nope.js"], readAssets(p.astro)).graph).toStrictEqual([]);
	});

	it("treats CSS as a leaf", () => {
		const p = project();
		p.asset("a.js", 'import"./t.css";');
		p.asset("t.css", 'a{background:url("./not-an-import.js")}');
		expect(closure(p.astro, ["a.js"], readAssets(p.astro)).graph).toStrictEqual(["a.js", "t.css"]);
	});
});

describe("hTML references", () => {
	it("parses attributes with double, single and no quotes", () => {
		expect(attributes("<link rel=\"stylesheet\" href='/a.css' crossorigin>")).toMatchObject({
			rel: "stylesheet",
			href: "/a.css",
			crossorigin: "",
		});
		expect(attributes("<script src=/x.js defer>")).toMatchObject({ src: "/x.js", defer: "" });
	});

	it("lowercases attribute names", () => {
		expect(attributes('<LINK HREF="/a.css">').href).toBe("/a.css");
	});

	it("finds script src, link href and island urls", () => {
		const html = `<link rel="stylesheet" href="/_astro/a.css"><script type="module" src="/_astro/m.js"></script>
			<astro-island component-url="/_astro/I.js" renderer-url="/_astro/client.js" before-hydration-url="/_astro/h.js"></astro-island>`;
		expect(astroAssets(extractReferences(html))).toStrictEqual([
			"I.js",
			"a.css",
			"client.js",
			"h.js",
			"m.js",
		]);
	});

	it("finds /_astro urls inside inline module scripts", () => {
		const html = '<script type="module">import("/_astro/late.js");</script>';
		expect(astroAssets(extractReferences(html))).toStrictEqual(["late.js"]);
	});

	it("handles link attributes in either order", () => {
		const html =
			'<link href="/_astro/a.css" rel="stylesheet"><link rel="stylesheet" href="/_astro/b.css">';
		expect(extractReferences(html).map((r) => r.rel)).toStrictEqual(["stylesheet", "stylesheet"]);
		expect(astroAssets(extractReferences(html))).toStrictEqual(["a.css", "b.css"]);
	});

	it("ignores references outside /_astro", () => {
		const html =
			'<link rel="icon" href="/favicon.svg"><script src="https://cdn.example.com/x.js"></script>';
		expect(astroAssets(extractReferences(html))).toStrictEqual([]);
	});

	it("drops query strings and decodes names", () => {
		const html = '<link rel="stylesheet" href="/_astro/my%20file.css?v=3">';
		expect(astroAssets(extractReferences(html))).toStrictEqual(["my file.css"]);
	});

	it("deduplicates repeated references", () => {
		const html =
			'<link rel="stylesheet" href="/_astro/a.css"><link rel="stylesheet" href="/_astro/a.css">';
		expect(astroAssets(extractReferences(html))).toStrictEqual(["a.css"]);
	});

	it("reads font preloads under /_astro/fonts", () => {
		const html = '<link rel="preload" as="font" href="/_astro/fonts/a.woff2" crossorigin>';
		expect(astroAssets(extractReferences(html))).toStrictEqual(["fonts/a.woff2"]);
	});
});

describe("hygiene checks", () => {
	it("flags source maps", () => {
		const p = project();
		p.asset("app.js.map", "{}");
		const violations = checkSourceMaps(readAssets(p.astro));
		expect(violations).toHaveLength(1);
		expect(violations[0].rule).toBe("no-source-maps");
		expect(violations[0].message).toContain("app.js.map");
	});

	it("passes a build without source maps", () => {
		const assets = readAssets(project().astro);
		expect(checkSourceMaps(assets)).toStrictEqual([]);
	});

	const DEV_CASES: [string, string][] = [
		["a localhost URL", 'fetch("http://localhost:4321/api")'],
		["console.log", 'console.log("hi")'],
		["a debugger statement", "function f(){debugger;return 1}"],
	];

	it.each(DEV_CASES)("flags %s in site code", (name, code) => {
		const p = project();
		p.asset("bad.js", code);
		const violations = checkDevCode(p.astro, ["bad.js"], TINY_BUDGET.forbidden);
		expect(violations.map((v) => v.message)).toStrictEqual([`bad.js contains ${name}`]);
	});

	it("does not flag harmless look-alikes", () => {
		const p = project();
		p.asset("ok.js", 'console.warn("x");const debuggerStatus=1;const home="https://example.com";');
		expect(checkDevCode(p.astro, ["ok.js"], TINY_BUDGET.forbidden)).toStrictEqual([]);
	});

	it("scans CSS as well as JS, and skips fonts", () => {
		const p = project();
		p.asset("a.css", "a{background:url(http://localhost/x.png)}");
		p.asset("f.woff2", "localhost");
		const violations = checkDevCode(p.astro, ["a.css", "f.woff2"], TINY_BUDGET.forbidden);
		expect(violations).toHaveLength(1);
	});

	it("reports each forbidden pattern once per file", () => {
		const p = project();
		p.asset("bad.js", 'console.log(1);debugger;fetch("localhost")');
		expect(checkDevCode(p.astro, ["bad.js"], TINY_BUDGET.forbidden)).toHaveLength(3);
	});
});

describe("budget evaluation", () => {
	const budget = TINY_BUDGET as unknown as Budget;

	it("passes a small graph", () => {
		const p = project();
		const assets = readAssets(p.astro);
		expect(
			checkSiteBudgets(["client.aaaa1111.js", "dep.bbbb2222.js"], assets, budget),
		).toStrictEqual([]);
	});

	it("flags a single chunk over the per-chunk JS budget", () => {
		const p = project();
		p.asset("huge.js", noise(20_000));
		const violations = checkSiteBudgets(["huge.js"], readAssets(p.astro), budget);
		expect(violations.map((v) => v.rule)).toContain("chunk-js-budget");
	});

	it("flags a single CSS chunk over the per-chunk CSS budget", () => {
		const p = project();
		p.asset("huge.css", noise(20_000));
		const violations = checkSiteBudgets(["huge.css"], readAssets(p.astro), budget);
		expect(violations.map((v) => v.rule)).toContain("chunk-css-budget");
	});

	it("flags a site whose chunks are each fine but sum over the total", () => {
		const p = project();
		const names = ["a", "b", "c", "d", "e"].map((n) => `${n}.js`);
		for (const n of names) {
			p.asset(n, noise(3500));
		}
		const violations = checkSiteBudgets(names, readAssets(p.astro), budget);
		expect(violations.map((v) => v.rule)).toStrictEqual(["site-js-budget"]);
	});

	it("flags total CSS over the site CSS budget", () => {
		const p = project();
		const names = ["a", "b", "c", "d", "e"].map((n) => `${n}.css`);
		for (const n of names) {
			p.asset(n, noise(3500));
		}
		expect(checkSiteBudgets(names, readAssets(p.astro), budget).map((v) => v.rule)).toStrictEqual([
			"site-css-budget",
		]);
	});

	it("refuses an empty graph instead of passing vacuously", () => {
		const violations = checkSiteBudgets([], new Map(), budget);
		expect(violations.map((v) => v.rule)).toStrictEqual(["empty-graph"]);
	});

	it("names the offending file and both numbers in the message", () => {
		const p = project();
		p.asset("huge.js", noise(20_000));
		const [violation] = checkSiteBudgets(["huge.js"], readAssets(p.astro), budget);
		expect(violation.message).toMatch(/huge\.js is \d+ B gzip \(budget 4096\)/u);
	});

	it("sums only the requested kind", () => {
		const p = project();
		const assets = readAssets(p.astro);
		const files = ["client.aaaa1111.js", "Base.dddd4444.css"];
		expect(sumGzip(files, assets, "css")).toBe(assets.get("Base.dddd4444.css")?.gzip);
		expect(sumGzip(files, assets, "js")).toBe(assets.get("client.aaaa1111.js")?.gzip);
	});
});

describe("route measurement", () => {
	const budget = TINY_BUDGET as unknown as Budget;
	const HTML = `<link rel="stylesheet" href="/_astro/Base.dddd4444.css"><link rel="preload" as="font" href="/_astro/fonts/f.woff2">
		<astro-island component-url="/_astro/Island.cccc3333.js" renderer-url="/_astro/client.aaaa1111.js"></astro-island>`;

	function measured(extra?: (p: FakeProject) => void, html = HTML) {
		const p = project();
		p.asset("fonts/f.woff2", noise(1000));
		extra?.(p);
		return measureRoute("/", html, p.astro, readAssets(p.astro));
	}

	it("counts the island, its renderer, their shared dependency, the CSS and the font", () => {
		const m = measured();
		expect(m.files).toStrictEqual([
			"Base.dddd4444.css",
			"Island.cccc3333.js",
			"client.aaaa1111.js",
			"dep.bbbb2222.js",
			"fonts/f.woff2",
		]);
		expect(m.requests).toBe(5);
		expect(m.fontsRaw).toBe(1000);
		expect(m.missing).toStrictEqual([]);
	});

	it("passes when the page is within every budget", () => {
		expect(checkRoute(measured(), budget)).toStrictEqual([]);
	});

	it("reports a referenced asset that is not in the build", () => {
		const m = measured(undefined, `${HTML}<script src="/_astro/gone.js"></script>`);
		const violations = checkRoute(m, budget);
		expect(violations).toHaveLength(1);
		expect(violations[0].rule).toBe("missing-asset");
		expect(violations[0].message).toContain("gone.js");
	});

	it("flags JS over the route budget", () => {
		const m = measured((p) => {
			p.asset("Island.cccc3333.js", `import"./dep.bbbb2222.js";${noise(20_000)}`);
		});
		expect(checkRoute(m, budget).map((v) => v.rule)).toContain("route-js-budget");
	});

	it("flags CSS over the route budget", () => {
		const m = measured((p) => {
			p.asset("Base.dddd4444.css", noise(20_000));
		});
		expect(checkRoute(m, budget).map((v) => v.rule)).toContain("route-css-budget");
	});

	it("flags fonts over the route budget", () => {
		const m = measured((p) => {
			p.asset("fonts/f.woff2", noise(9000));
		});
		expect(checkRoute(m, budget).map((v) => v.rule)).toContain("route-fonts-budget");
	});

	it("flags too many requests", () => {
		const html = `${HTML}${Array.from({ length: 12 }, (_, i) => `<script src="/_astro/x${i}.js"></script>`).join("")}`;
		const m = measured((p) => {
			for (let i = 0; i < 12; i += 1) {
				p.asset(`x${i}.js`, "export {};");
			}
		}, html);
		expect(checkRoute(m, budget).map((v) => v.rule)).toContain("route-requests-budget");
	});

	it("refuses a route that has no budget", () => {
		const m = measured();
		const violations = checkRoute({ ...m, route: "/unbudgeted" }, budget);
		expect(violations[0].message).toContain("no budget defined for route /unbudgeted");
	});

	it("notices when the offline graph misses something a page loads", () => {
		const m = measured();
		const violations = checkGraphCoversRoute(m, ["client.aaaa1111.js"]);
		expect(violations.map((v) => v.rule)).toStrictEqual([
			"graph-incomplete",
			"graph-incomplete",
			"graph-incomplete",
		]);
		expect(checkGraphCoversRoute(m, m.files)).toStrictEqual([]);
	});

	it("does not demand fonts in the offline graph", () => {
		const m = measured();
		expect(
			checkGraphCoversRoute(
				m,
				m.files.filter((f) => !f.endsWith(".woff2")),
			),
		).toStrictEqual([]);
	});
});

describe("withHeadroom", () => {
	it("adds the headroom and rounds up to a whole KiB", () => {
		expect(withHeadroom(1000, 0.1)).toBe(2048);
		expect(withHeadroom(10_000, 0.1)).toBe(11_264);
	});

	it("never goes below the measured value", () => {
		for (const value of [1, 100, 1023, 1024, 65_535, 221_148]) {
			expect(withHeadroom(value, 0.1)).toBeGreaterThanOrEqual(value * 1.1);
		}
	});

	it("is a multiple of 1024", () => {
		expect(withHeadroom(54_321, 0.1) % 1024).toBe(0);
	});

	it("is monotonic", () => {
		expect(withHeadroom(200_000, 0.1)).toBeGreaterThanOrEqual(withHeadroom(100_000, 0.1));
	});
});

describe("discovering islands and stylesheets in the source", () => {
	it("finds components rendered with a client directive", () => {
		const p = project();
		p.write(
			"src/pages/a.astro",
			'<Header client:load /><Footer client:idle title="x" /><Plain /><Deep.Widget client:visible />\n',
		);
		expect(islandComponents(p.root)).toStrictEqual(["Deep.Widget", "Footer", "Header", "Island"]);
	});

	it("reads attributes before the directive", () => {
		const p = project();
		p.write("src/pages/b.astro", '<Chart data={rows} theme="dark" client:only="react" />\n');
		expect(islandComponents(p.root)).toContain("Chart");
	});

	it("ignores vendored sources and node_modules", () => {
		const p = project();
		p.write("src/ui/vendor/x.astro", "<Vendored client:load />\n");
		p.write("plugins/p/node_modules/q/y.astro", "<Hidden client:load />\n");
		expect(islandComponents(p.root)).not.toContain("Vendored");
		expect(islandComponents(p.root)).not.toContain("Hidden");
	});

	it("includes plugin components", () => {
		const p = project();
		p.write("plugins/blog/src/astro/Embed.astro", "<Player client:visible />\n");
		expect(islandComponents(p.root)).toContain("Player");
	});

	it("maps pages and layouts to the stylesheet names Astro generates", () => {
		const p = project();
		p.write("src/pages/posts/[slug].astro", "");
		p.write("src/pages/lab.astro", "");
		p.write("src/pages/docs/[...path].astro", "");
		const stems = styleStems(p.root);
		expect(stems).toStrictEqual(expect.arrayContaining(["Base", "_slug_", "lab", "components"]));
		expect(stems).not.toContain("index");
	});

	it("finds a component's own stylesheet that it links by address, not a package's", () => {
		const p = project();
		p.write(
			"plugins/blog/src/astro/Embed.astro",
			'import own from "./embed-card.css?url";\nimport font from "@fontsource/x/wght.css?url";\n',
		);
		expect(styleStems(p.root)).toContain("embed-card");
		expect(styleStems(p.root)).not.toContain("wght");
	});

	it("selects files by stem and extension", () => {
		const p = project();
		p.asset("lab.AAAA.css", "");
		p.asset("lab.BBBB.js", "");
		p.asset("labyrinth.CCCC.js", "");
		const assets = readAssets(p.astro);
		expect(filesForStem("lab", assets, "css")).toStrictEqual(["lab.AAAA.css"]);
		expect(filesForStem("lab", assets).toSorted()).toStrictEqual(["lab.AAAA.css", "lab.BBBB.js"]);
	});

	it("roots include the renderer, islands, layout CSS and hoisted scripts", () => {
		const p = project();
		p.asset("Form.astro_astro_type_script_index_0_lang.zzzz.js", "");
		const roots = islandRoots(p.root, readAssets(p.astro));
		expect(roots).toStrictEqual(
			expect.arrayContaining([
				"client.aaaa1111.js",
				"Island.cccc3333.js",
				"Base.dddd4444.css",
				"Form.astro_astro_type_script_index_0_lang.zzzz.js",
			]),
		);
	});

	it("never roots a file that merely starts with a page stem", () => {
		const p = project();
		p.write("src/pages/lab.astro", "");
		p.asset("index.es.huge.js", noise(100));
		p.asset("laboratory.xxxx.css", "");
		const roots = islandRoots(p.root, readAssets(p.astro));
		expect(roots).not.toContain("index.es.huge.js");
		expect(roots).not.toContain("laboratory.xxxx.css");
	});
});

describe("the committed budget file", () => {
	it("documents itself", () => {
		expect(BUDGET._doc).toContain("headroom");
		expect(BUDGET._doc).toContain("check:bundle:suggest");
	});

	it("uses 10% headroom", () => {
		expect(BUDGET.headroom).toBe(0.1);
	});

	it("has whole-KiB byte budgets", () => {
		const numbers = [
			BUDGET.chunk.jsGzip,
			BUDGET.chunk.cssGzip,
			BUDGET.site.jsGzip,
			BUDGET.site.cssGzip,
			...Object.values(BUDGET.routes).flatMap((r) => [r.jsGzip, r.cssGzip, r.fontsRaw]),
		];
		for (const n of numbers) {
			expect(n % 1024).toBe(0);
			expect(n).toBeGreaterThan(0);
		}
	});

	it("budgets a representative set of routes, each backed by a real page", () => {
		const pages: Record<string, string> = {
			"/": "src/pages/index.astro",
			"/posts": "src/pages/posts/index.astro",
			"/posts/*": "src/pages/posts/[slug].astro",
			"/series": "src/pages/series/index.astro",
			"/projects": "src/pages/projects/index.astro",
			"/notes": "src/pages/notes/index.astro",
			"/archive": "src/pages/archive.astro",
			"/search": "src/pages/search.astro",
		};
		expect(Object.keys(BUDGET.routes).toSorted()).toStrictEqual(Object.keys(pages).toSorted());
		for (const page of Object.values(pages)) {
			expect(existsSync(fromRoot(page)), page).toBe(true);
		}
	});

	it("is internally consistent: a chunk never exceeds the site, a route never exceeds the site", () => {
		expect(BUDGET.chunk.jsGzip).toBeLessThanOrEqual(BUDGET.site.jsGzip);
		expect(BUDGET.chunk.cssGzip).toBeLessThanOrEqual(BUDGET.site.cssGzip);
		for (const [route, r] of Object.entries(BUDGET.routes)) {
			expect(r.jsGzip, route).toBeLessThanOrEqual(BUDGET.site.jsGzip);
			expect(r.cssGzip, route).toBeLessThanOrEqual(BUDGET.site.cssGzip);
		}
	});

	it("keeps hard ceilings that a casual budget edit cannot cross (raise these deliberately)", () => {
		expect(BUDGET.chunk.jsGzip).toBeLessThanOrEqual(80 * 1024);
		expect(BUDGET.chunk.cssGzip).toBeLessThanOrEqual(72 * 1024);
		expect(BUDGET.site.jsGzip).toBeLessThanOrEqual(256 * 1024);
		expect(BUDGET.site.cssGzip).toBeLessThanOrEqual(80 * 1024);
		for (const [route, r] of Object.entries(BUDGET.routes)) {
			expect(r.jsGzip, route).toBeLessThanOrEqual(224 * 1024);
			expect(r.cssGzip, route).toBeLessThanOrEqual(80 * 1024);
			expect(r.fontsRaw, route).toBeLessThanOrEqual(128 * 1024);
			expect(r.requests, route).toBeLessThanOrEqual(32);
		}
	});

	it("forbids the dev-only strings the issue lists", () => {
		const names = BUDGET.forbidden.map((f) => f.name).join(" | ");
		for (const word of ["localhost", "console.log", "debugger", "source map"]) {
			expect(names).toContain(word);
		}
	});

	it.each(BUDGET.forbidden.map((f) => [f.name, f.pattern] as const))(
		"forbidden pattern for %s compiles",
		(_name, pattern) => {
			expect(() => compile(pattern)).not.toThrow();
		},
	);

	it("lists every rule id the gate can raise in RULES", () => {
		expect(RULES).toStrictEqual(
			expect.arrayContaining([
				"no-source-maps",
				"no-dev-code",
				"site-js-budget",
				"route-js-budget",
				"missing-asset",
			]),
		);
		expect(new Set(RULES).size).toBe(RULES.length);
	});
});

function gate(p: FakeProject, ...args: string[]) {
	return run("bun", [CHECK_BUNDLE, ...args], { cwd: p.root, env: cleanEnv({ BUNDLE_URL: "" }) });
}

describe("the check:bundle command on a synthetic build", () => {
	it("exits 2 with an instruction when there is no build", () => {
		const p = project();
		p.remove();
		const empty = project();
		rmFakeBuild(empty);
		const result = gate(empty);
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("bun run build");
	});

	it("exits 0 for a healthy build and says what it measured", () => {
		const result = gate(project());
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/check:bundle \d+ assets, site graph \d+ files/u);
	});

	it("exits 1 and names the rule when a source map ships", () => {
		const p = project();
		p.asset("client.aaaa1111.js.map", "{}");
		const result = gate(p);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[no-source-maps]");
	});

	it("exits 1 when site code contains a dev-only string", () => {
		const p = project();
		p.asset("Island.cccc3333.js", 'import"./dep.bbbb2222.js";console.log("dev");');
		const result = gate(p);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[no-dev-code]");
		expect(result.stderr).toContain("console.log");
	});

	it("does not fail on dev strings in admin-only chunks that visitors never load", () => {
		const p = project();
		p.asset("AdminPanel.eeee5555.js", 'console.log("admin");debugger;');
		const result = gate(p);
		expect(result.status, result.stderr).toBe(0);
	});

	it("exits 1 when a chunk exceeds the budget", () => {
		const p = project();
		p.asset("Island.cccc3333.js", `import"./dep.bbbb2222.js";${noise(20_000)}`);
		const result = gate(p);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[chunk-js-budget]");
	});

	it("exits 1 for an empty site graph", () => {
		const p = project();
		p.write("src/pages/index.astro", "<p>no islands</p>\n");
		p.write("src/layouts/Base.astro", "");
		for (const name of ["client.aaaa1111.js", "Island.cccc3333.js", "Base.dddd4444.css"]) {
			p.asset(name.replace(/^/u, "renamed-"), "");
		}
		rmFakeBuild(p, true);
		p.asset("unrelated.js", "export {};");
		const result = gate(p);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[empty-graph]");
	});

	it("refuses --url with no value", () => {
		const result = gate(project(), "--url");
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("--url needs an http(s) URL");
	});

	it("refuses --url followed by another flag", () => {
		const result = gate(project(), "--url", "--measure");
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("--url needs an http(s) URL");
	});

	it("prints machine-readable measurements with --measure", () => {
		const result = gate(project(), "--measure");
		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(result.stdout) as { graphFiles: number; siteJsGzip: number };
		expect(parsed.graphFiles).toBeGreaterThan(0);
		expect(parsed.siteJsGzip).toBeGreaterThan(0);
	});

	it("prints a regenerated budget with --suggest that passes the same build", () => {
		const p = project();
		const suggested = gate(p, "--suggest");
		expect(suggested.status, suggested.stderr).toBe(0);
		const budget = JSON.parse(suggested.stdout) as Budget;
		expect(budget.headroom).toBe(0.1);
		p.write("config/bundle-budget.json", suggested.stdout);
		expect(gate(p).status).toBe(0);
	});
});

function rmFakeBuild(p: FakeProject, keepDir = false): void {
	const base = path.join(p.root, ".cloudflare");
	run("rm", ["-rf", keepDir ? path.join(p.astro) : base]);
	if (keepDir) {
		run("mkdir", ["-p", p.astro]);
	}
}

function required<T>(value: T | null | undefined): T {
	if (value === null || value === undefined) {
		throw new Error("a required value is missing: the surrounding suite should have been skipped");
	}
	return value;
}

const REAL_BUILD = findAstroDir(fromRoot());
if (!REAL_BUILD) {
	console.warn(
		"SKIPPED real-build bundle checks: run `bun run build` first (no .cloudflare/output found).",
	);
}

describe.skipIf(!REAL_BUILD)("the real production build", () => {
	// `describe.skipIf` still runs this factory, so nothing here may need the build until a test runs.
	let dir = "";
	let assets = new Map<string, Asset>();
	let graph: string[] = [];
	let lazy: string[] = [];

	beforeAll(() => {
		dir = required(REAL_BUILD);
		assets = readAssets(dir);
		({ graph, lazy } = closure(dir, islandRoots(fromRoot(), assets), assets));
	});

	it("passes `bun run check:bundle` (offline mode)", () => {
		const result = run("bun", [CHECK_BUNDLE], { cwd: fromRoot() });
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	});

	it("ships no source maps", () => {
		expect(checkSourceMaps(assets)).toStrictEqual([]);
	});

	it("has the contents list, the one island, and the site's scripts in the graph", () => {
		const names = graph.map((f) => f.split(".")[0]);
		expect(names).toStrictEqual(expect.arrayContaining(["client", "ArticleOutline", "Base"]));
	});

	it("has a rule for every StyleX class its scripts put on an element", () => {
		// What is drawn only in the browser can miss its styles without any error: the stylesheet
		// is written by the server's build, and the library's own is cut to what the site uses.
		const inGraph = [...graph, ...lazy];
		// The library's Theme uses a class that its own stylesheet has no rule for.
		const theme = readFileSync(
			fromRoot("node_modules/@astryxdesign/core/dist/theme/Theme.js"),
			"utf8",
		);
		const library = readFileSync(
			fromRoot("node_modules/@astryxdesign/core/dist/astryx.css"),
			"utf8",
		);
		const isTheirs = (name: string) => theme.includes(name) && !library.includes(name);
		const css = [...inGraph, ...assets.keys()]
			.filter((f) => /^(?:Base|components|_slug_|index)\..*\.css$/u.test(f))
			.map((file) => readText(dir, file))
			.join("\n");
		const ruled = new Set(Array.from(css.matchAll(/\.(x[0-9a-z]{4,})/gu), (m) => m[1]));
		const missing = inGraph
			.filter((f) => f.endsWith(".js"))
			.flatMap((file) =>
				Array.from(
					readText(dir, file).matchAll(/["'`](x[0-9a-z]{4,}(?: x[0-9a-z]{4,})*)["'`]/gu),
					(m) => m[1],
				)
					.flatMap((list) => (list ?? "").split(" "))
					.filter((name) => /\d/u.test(name) && !ruled.has(name) && !isTheirs(name))
					.map((name) => `${file}: ${name}`),
			);
		expect(missing).toStrictEqual([]);
	});

	it("keeps the multi-megabyte admin bundle out of the site graph", () => {
		for (const admin of ["index.es", "PluginRegistry", "lib", "CodeEditor", "YoutubeLogo.es"]) {
			expect(
				graph.some((f) => f.startsWith(`${admin}.`)),
				admin,
			).toBe(false);
		}
	});

	it("keeps every file in the graph under the per-chunk budget with headroom to spare", () => {
		for (const file of graph) {
			const asset = assets.get(file);
			const limit = asset?.kind === "css" ? BUDGET.chunk.cssGzip : BUDGET.chunk.jsGzip;
			expect(asset?.gzip ?? 0, file).toBeLessThanOrEqual(limit);
		}
	});

	it("is within the site-wide budget", () => {
		expect(sumGzip(graph, assets, "js")).toBeLessThanOrEqual(BUDGET.site.jsGzip);
		expect(sumGzip(graph, assets, "css")).toBeLessThanOrEqual(BUDGET.site.cssGzip);
	});

	it("budgets are not wildly loose: the real size uses at least 70% of the allowance", () => {
		expect(sumGzip(graph, assets, "js") / BUDGET.site.jsGzip).toBeGreaterThan(0.7);
		expect(sumGzip(graph, assets, "css") / BUDGET.site.cssGzip).toBeGreaterThan(0.7);
	});

	it("contains no dev-only code in anything a visitor downloads", () => {
		expect(checkDevCode(dir, graph, BUDGET.forbidden)).toStrictEqual([]);
	});

	it("every file in the graph exists on disk", () => {
		for (const file of graph) {
			expect(existsSync(path.join(dir, file)), file).toBe(true);
		}
	});
});

const BUNDLE_URL = process.env.BUNDLE_URL;
if (!BUNDLE_URL) {
	console.warn(
		"SKIPPED page-crawl bundle checks: set BUNDLE_URL to a running preview (e.g. http://localhost:4321).",
	);
}

describe.skipIf(!BUNDLE_URL || !REAL_BUILD)("crawling a running preview", () => {
	it("passes `check:bundle --url` against the live pages", () => {
		const result = run("bun", [CHECK_BUNDLE, "--url", required(BUNDLE_URL)], { cwd: fromRoot() });
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
		expect(result.stdout).toContain("routes crawled");
	});

	it("serves every referenced /_astro asset (HTTP 200) and the offline graph covers every page", async () => {
		const base = required(BUNDLE_URL);
		const dir = required(REAL_BUILD);
		const assets = readAssets(dir);
		const { graph } = closure(dir, islandRoots(fromRoot(), assets), assets);
		for (const route of ["/", "/posts", "/series", "/projects", "/notes"]) {
			const res = await fetch(new URL(route, base));
			expect(res.ok, route).toBe(true);
			const measure = measureRoute(route, await res.text(), dir, assets);
			expect(measure.missing, route).toStrictEqual([]);
			expect(checkGraphCoversRoute(measure, graph), route).toStrictEqual([]);
			for (const file of measure.files) {
				const asset = await fetch(new URL(`/_astro/${file}`, base), { method: "HEAD" });
				expect(asset.status, `${route} -> ${file}`).toBe(200);
			}
		}
	});
});
