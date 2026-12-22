/**
 * Bundle-size and bundle-hygiene gate for the production build (`bun run build` first).
 *
 * Bun scripts/check-bundle.ts static checks + island budgets (build output only) bun
 * scripts/check-bundle.ts --url http://localhost:4321 also crawl real pages from a running preview
 * bun scripts/check-bundle.ts --measure print what is measured, as JSON, and exit 0 bun
 * scripts/check-bundle.ts --suggest print a budget file (measured + headroom), exit 0
 *
 * The client asset directory also contains the whole EmDash admin app (several megabytes). Visitors
 * never download it, so budgets apply to the _site graph_: the JavaScript and CSS that the public
 * pages load, found either by crawling pages (`--url`) or, offline, from the island components the
 * source renders with a `client:` directive plus everything those import statically.
 *
 * Budgets live in config/bundle-budget.json (gzip level 9 bytes: measured size + 10% headroom).
 * Exit codes: 0 ok, 1 budget or hygiene violation, 2 the gate could not run (no build, bad
 * config).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

export interface Asset {
	/** File name inside the `_astro` directory. */
	name: string;
	kind: "js" | "css" | "font" | "map" | "other";
	raw: number;
	gzip: number;
}

export interface Budget {
	headroom: number;
	chunk: { jsGzip: number; cssGzip: number };
	site: { jsGzip: number; cssGzip: number };
	routes: Record<string, { jsGzip: number; cssGzip: number; fontsRaw: number; requests: number }>;
	/** Strings that must not appear in code a visitor downloads. */
	forbidden: { name: string; pattern: string }[];
}

export interface Measurement {
	assets: Map<string, Asset>;
	/** Files of the site graph (initial, statically imported). */
	graph: string[];
	/** Files only reachable through dynamic import (loaded on demand). */
	lazy: string[];
}

const KIND: Record<string, Asset["kind"]> = {
	".js": "js",
	".mjs": "js",
	".css": "css",
	".woff2": "font",
	".woff": "font",
	".map": "map",
};

/** Locate the client `_astro` directory of the Cloudflare build. */
export function findAstroDir(root: string): string | null {
	const base = path.join(root, ".cloudflare/output");
	let versions: string[];
	try {
		versions = readdirSync(base);
	} catch {
		return null;
	}
	for (const version of versions) {
		const workers = path.join(base, version, "workers");
		let names: string[];
		try {
			names = readdirSync(workers);
		} catch {
			continue;
		}
		for (const name of names) {
			const candidate = path.join(workers, name, "assets", "_astro");
			try {
				if (statSync(candidate).isDirectory()) {
					return candidate;
				}
			} catch {
				// not this worker
			}
		}
	}
	return null;
}

/** Read every file in the directory (top level and fonts/) with raw and gzip sizes. */
export function readAssets(dir: string): Map<string, Asset> {
	const assets = new Map<string, Asset>();
	const walk = (sub: string): void => {
		for (const entry of readdirSync(path.join(dir, sub), { withFileTypes: true })) {
			const rel = path.join(sub, entry.name);
			if (entry.isDirectory()) {
				walk(rel);
				continue;
			}
			const buffer = readFileSync(path.join(dir, rel));
			const kind = KIND[path.extname(entry.name)] ?? "other";
			const compressible = kind === "js" || kind === "css";
			assets.set(rel, {
				name: rel,
				kind,
				raw: buffer.length,
				gzip: compressible ? gzipSync(buffer, { level: 9 }).length : buffer.length,
			});
		}
	};
	walk("");
	return assets;
}

const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*["'](\.\/[^"']+\.(?:js|css))["']/gu;
const DYNAMIC_IMPORT = /\bimport\(\s*["'`](\.\/[^"'`]+\.js)["'`]\s*\)/gu;

/** Relative files a module imports statically and dynamically. */
export function parseImports(source: string): { static: string[]; dynamic: string[] } {
	const dynamicImports = new Set([...source.matchAll(DYNAMIC_IMPORT)].map((m) => m[1].slice(2)));
	const staticImports = new Set(
		[...source.matchAll(STATIC_IMPORT)]
			.map((m) => m[1].slice(2))
			.filter((f) => !dynamicImports.has(f)),
	);
	return { static: [...staticImports], dynamic: [...dynamicImports] };
}

/** The static import closure of `roots` plus the set of dynamically imported files. */
export function closure(
	dir: string,
	roots: string[],
	assets: Map<string, Asset>,
): { graph: string[]; lazy: string[] } {
	const graph = new Set<string>();
	const lazy = new Set<string>();
	const queue = [...roots];
	for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
		if (graph.has(file) || !assets.has(file)) {
			continue;
		}
		graph.add(file);
		if (assets.get(file)?.kind !== "js") {
			continue;
		}
		const imports = parseImports(readFileSync(path.join(dir, file), "utf8"));
		queue.push(...imports.static);
		for (const file2 of imports.dynamic) {
			lazy.add(file2);
		}
	}
	for (const file of graph) {
		lazy.delete(file);
	}
	return { graph: [...graph].toSorted(), lazy: [...lazy].toSorted() };
}

/** The first group of every match in the Astro sources of the site and its plugins. */
function findInSources(root: string, pattern: RegExp): string[] {
	const names = new Set<string>();
	const walk = (dir: string): void => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (entry.name !== "node_modules" && entry.name !== "vendor") {
					walk(full);
				}
			} else if (entry.name.endsWith(".astro")) {
				for (const m of readFileSync(full, "utf8").matchAll(pattern)) {
					names.add(m[1]);
				}
			}
		}
	};
	for (const sub of ["src", "plugins"]) {
		try {
			walk(path.join(root, sub));
		} catch {
			// directory missing
		}
	}
	return [...names].toSorted();
}

/** Names of components rendered with a `client:` directive in the Astro sources. */
export const islandComponents = (root: string): string[] =>
	findInSources(root, /<([A-Z][\w.]*)\b[^>]*\bclient:[a-z]+/gu);

/** Own stylesheets that a component links by address, for the pages it is on (`./x.css?url`). */
export const linkedStyles = (root: string): string[] =>
	findInSources(root, /from "\.{1,2}\/(?:[\w-]+\/)*([\w-]+)\.css\?url"/gu);

/** Asset files whose name (before the content hash) is `stem`, or an island's hoisted script. */
export function filesForStem(
	stem: string,
	assets: Map<string, Asset>,
	ext: "js" | "css" | "any" = "any",
): string[] {
	const out: string[] = [];
	const accepts = (base: string): boolean =>
		ext === "any" ? /\.(?:js|css)$/u.test(base) : base.endsWith(`.${ext}`);
	for (const name of assets.keys()) {
		const base = path.basename(name);
		if (base.startsWith(`${stem}.`) && accepts(base)) {
			out.push(name);
		}
	}
	return out;
}

/** Page file names as Astro names their stylesheet: `[slug].astro` -> `_slug_`. */
function pageStems(root: string): string[] {
	const stems = new Set<string>();
	const walk = (dir: string): void => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			if (entry.isDirectory()) {
				walk(path.join(dir, entry.name));
			} else if (entry.name.endsWith(".astro")) {
				const stem = entry.name.replace(/\.astro$/u, "").replaceAll(/\[(.+?)\]/gu, "_$1_");
				if (stem !== "index") {
					stems.add(stem);
				}
			}
		}
	};
	try {
		walk(path.join(root, "src/pages"));
	} catch {
		// no pages directory
	}
	return [...stems];
}

/** Stems of the stylesheets the layouts and pages emit (`Base.astro` -> `Base.<hash>.css`). */
export function styleStems(root: string): string[] {
	let layouts: string[] = [];
	try {
		layouts = readdirSync(path.join(root, "src/layouts"))
			.filter((f) => f.endsWith(".astro"))
			.map((f) => f.replace(/\.astro$/u, ""));
	} catch {
		// no layouts directory
	}
	return [...layouts, ...pageStems(root), ...linkedStyles(root), "components"];
}

/** Roots of the site graph without a server: the React client runtime, every island and the CSS. */
export function islandRoots(root: string, assets: Map<string, Asset>): string[] {
	const roots = ["client", ...islandComponents(root)].flatMap((stem) => filesForStem(stem, assets));
	roots.push(...styleStems(root).flatMap((stem) => filesForStem(stem, assets, "css")));
	// `<script>` blocks in .astro files are hoisted into `<Name>.astro_astro_type_script_*` chunks.
	for (const name of assets.keys()) {
		if (name.includes(".astro_astro_type_script_") && !roots.includes(name)) {
			roots.push(name);
		}
	}
	return [...new Set(roots)];
}

export interface Reference {
	url: string;
	/** Where in the document the reference was found. */
	via: "script" | "link" | "island" | "inline";
	rel?: string;
}

const ASTRO_URL = /\/_astro\/[\w./%-]+\.(?:js|css|woff2?|png|jpe?g|webp|avif|svg)/gu;

/** Attributes of one tag as a map (case-insensitive names, quotes optional). */
export function attributes(tag: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const m of tag.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gu)) {
		const values: (string | undefined)[] = [m[2], m[3], m[4]];
		out[m[1].toLowerCase()] = values.find((v) => v !== undefined) ?? "";
	}
	return out;
}

/** Every script, stylesheet, preload and island reference in an HTML document. */
export function extractReferences(html: string): Reference[] {
	const refs: Reference[] = [];
	for (const m of html.matchAll(/<script\b[^>]*>/giu)) {
		const attrs = attributes(m[0]);
		if (attrs.src) {
			refs.push({ url: attrs.src, via: "script" });
		}
	}
	for (const m of html.matchAll(/<link\b[^>]*>/giu)) {
		const attrs = attributes(m[0]);
		if (attrs.href) {
			refs.push({ url: attrs.href, via: "link", rel: attrs.rel });
		}
	}
	for (const m of html.matchAll(/<astro-island\b[^>]*>/giu)) {
		const attrs = attributes(m[0]);
		for (const key of ["component-url", "renderer-url", "before-hydration-url"]) {
			if (attrs[key]) {
				refs.push({ url: attrs[key], via: "island" });
			}
		}
	}
	for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)) {
		for (const u of m[1].matchAll(ASTRO_URL)) {
			refs.push({ url: u[0], via: "inline" });
		}
	}
	return refs;
}

/** The `_astro` asset names (relative) among references; drops duplicates. */
export function astroAssets(refs: Reference[]): string[] {
	const names = new Set<string>();
	for (const ref of refs) {
		const m = /^\/_astro\/([^?#]+)/u.exec(ref.url);
		if (m) {
			names.add(decodeURIComponent(m[1]));
		}
	}
	return [...names].toSorted();
}

export interface Violation {
	rule: string;
	message: string;
}

/** Rule names that appear in violations; stable identifiers used by tests and CI logs. */
export const RULES = [
	"no-source-maps",
	"no-dev-code",
	"chunk-js-budget",
	"chunk-css-budget",
	"site-js-budget",
	"site-css-budget",
	"route-js-budget",
	"route-css-budget",
	"route-fonts-budget",
	"route-requests-budget",
	"missing-asset",
	"graph-incomplete",
	"empty-graph",
] as const;

/** Source maps in the shipped directory. */
export function checkSourceMaps(assets: Map<string, Asset>): Violation[] {
	return [...assets.values()]
		.filter((a) => a.kind === "map")
		.map((a) => ({
			rule: "no-source-maps",
			message: `${a.name} is a source map; it would ship publicly`,
		}));
}

/** Dev-only strings in files visitors download. */
export function checkDevCode(
	dir: string,
	files: string[],
	forbidden: Budget["forbidden"],
): Violation[] {
	const out: Violation[] = [];
	for (const file of files) {
		if (!/\.(?:js|css)$/u.test(file)) {
			continue;
		}
		const text = readFileSync(path.join(dir, file), "utf8");
		for (const { name, pattern } of forbidden) {
			if (new RegExp(pattern, "u").test(text)) {
				out.push({ rule: "no-dev-code", message: `${file} contains ${name}` });
			}
		}
	}
	return out;
}

/** Sum of one kind over files, in gzip bytes. */
export function sumGzip(files: string[], assets: Map<string, Asset>, kind: Asset["kind"]): number {
	let total = 0;
	for (const f of files) {
		const asset = assets.get(f);
		total += asset?.kind === kind ? asset.gzip : 0;
	}
	return total;
}

/** Per-chunk and site-wide budgets. */
export function checkSiteBudgets(
	graph: string[],
	assets: Map<string, Asset>,
	budget: Budget,
): Violation[] {
	const out: Violation[] = [];
	if (graph.length === 0) {
		return [
			{
				rule: "empty-graph",
				message: "the site graph is empty: no island or page asset was found",
			},
		];
	}
	for (const file of graph) {
		const asset = assets.get(file);
		if (!asset) {
			continue;
		}
		if (asset.kind === "js" && asset.gzip > budget.chunk.jsGzip) {
			out.push({
				rule: "chunk-js-budget",
				message: `${file} is ${asset.gzip} B gzip (budget ${budget.chunk.jsGzip})`,
			});
		}
		if (asset.kind === "css" && asset.gzip > budget.chunk.cssGzip) {
			out.push({
				rule: "chunk-css-budget",
				message: `${file} is ${asset.gzip} B gzip (budget ${budget.chunk.cssGzip})`,
			});
		}
	}
	const js = sumGzip(graph, assets, "js");
	const css = sumGzip(graph, assets, "css");
	if (js > budget.site.jsGzip) {
		out.push({
			rule: "site-js-budget",
			message: `site JS is ${js} B gzip (budget ${budget.site.jsGzip})`,
		});
	}
	if (css > budget.site.cssGzip) {
		out.push({
			rule: "site-css-budget",
			message: `site CSS is ${css} B gzip (budget ${budget.site.cssGzip})`,
		});
	}
	return out;
}

export interface RouteMeasure {
	route: string;
	jsGzip: number;
	cssGzip: number;
	fontsRaw: number;
	requests: number;
	files: string[];
	missing: string[];
}

/** Measure a page from the references in its HTML. */
export function measureRoute(
	route: string,
	html: string,
	dir: string,
	assets: Map<string, Asset>,
): RouteMeasure {
	const refs = astroAssets(extractReferences(html));
	const existing = refs.filter((r) => assets.has(r));
	const missing = refs.filter((r) => !assets.has(r));
	const roots = existing.filter((r) => /\.(?:js|css)$/u.test(r));
	const { graph } = closure(dir, roots, assets);
	const fonts = existing.filter((r) => assets.get(r)?.kind === "font");
	const files = [...new Set([...graph, ...fonts])].toSorted();
	return {
		route,
		jsGzip: sumGzip(graph, assets, "js"),
		cssGzip: sumGzip(graph, assets, "css"),
		fontsRaw: fonts.reduce((sum, f) => sum + (assets.get(f)?.raw ?? 0), 0),
		requests: files.length,
		files,
		missing,
	};
}

/** Compare one route's measurement with its budget. */
export function checkRoute(measure: RouteMeasure, budget: Budget): Violation[] {
	const out: Violation[] = measure.missing.map((m) => ({
		rule: "missing-asset",
		message: `${measure.route} references /_astro/${m}, which is not in the build output`,
	}));
	const limit = Object.entries(budget.routes).find(([route]) => route === measure.route)?.[1];
	if (!limit) {
		return [
			...out,
			{ rule: "route-js-budget", message: `no budget defined for route ${measure.route}` },
		];
	}
	const rows: [Violation["rule"], string, number, number][] = [
		["route-js-budget", "JS gzip", measure.jsGzip, limit.jsGzip],
		["route-css-budget", "CSS gzip", measure.cssGzip, limit.cssGzip],
		["route-fonts-budget", "font bytes", measure.fontsRaw, limit.fontsRaw],
		["route-requests-budget", "requests", measure.requests, limit.requests],
	];
	for (const [rule, label, actual, max] of rows) {
		if (actual > max) {
			out.push({ rule, message: `${measure.route}: ${label} ${actual} exceeds budget ${max}` });
		}
	}
	return out;
}

/** Files a page loads that the offline (island-based) graph does not know about. */
export function checkGraphCoversRoute(measure: RouteMeasure, graph: string[]): Violation[] {
	const known = new Set(graph);
	return measure.files
		.filter((f) => /\.(?:js|css)$/u.test(f) && !known.has(f))
		.map((f) => ({
			rule: "graph-incomplete",
			message: `${measure.route} loads ${f}, which the offline site graph misses (a new island or stylesheet root?)`,
		}));
}

/** Round up to a whole KiB after adding headroom. */
export function withHeadroom(value: number, headroom: number): number {
	return Math.ceil((value * (1 + headroom)) / 1024) * 1024;
}

const BUDGET_FILE = "config/bundle-budget.json";

function loadBudget(root: string): Budget {
	return JSON.parse(readFileSync(path.join(root, BUDGET_FILE), "utf8")) as Budget;
}

async function fetchHtml(base: string, route: string): Promise<string> {
	const res = await fetch(new URL(route, base), { headers: { "user-agent": "check-bundle" } });
	if (!res.ok) {
		throw new Error(`${route} returned HTTP ${res.status}`);
	}
	return res.text();
}

function firstPostSlug(root: string): string {
	const seed = JSON.parse(readFileSync(path.join(root, "seed/seed.json"), "utf8")) as {
		content: { posts: { slug: string }[] };
	};
	return seed.content.posts[0].slug;
}

function log(line: string): void {
	process.stdout.write(`${line}\n`);
}

async function main(): Promise<number> {
	const args = process.argv.slice(2);
	const root = process.cwd();
	const urlIndex = args.indexOf("--url");
	const base = urlIndex === -1 ? process.env.BUNDLE_URL : args[urlIndex + 1];
	if (urlIndex !== -1 && !/^https?:\/\//u.test(base ?? "")) {
		process.stderr.write(
			"check:bundle: --url needs an http(s) URL, for example --url http://localhost:4321\n",
		);
		return 2;
	}
	const measureOnly = args.includes("--measure");
	const suggest = args.includes("--suggest");

	const dir = findAstroDir(root);
	if (!dir) {
		process.stderr.write(
			"check:bundle: no build output (.cloudflare/output/*/workers/*/assets/_astro). Run `bun run build`.\n",
		);
		return 2;
	}
	const assets = readAssets(dir);
	const budget = loadBudget(root);
	const roots = islandRoots(root, assets);
	const { graph, lazy } = closure(dir, roots, assets);
	const violations: Violation[] = [
		...checkSourceMaps(assets),
		...checkSiteBudgets(graph, assets, budget),
		...checkDevCode(dir, graph, budget.forbidden),
	];

	const measures: RouteMeasure[] = [];
	if (base) {
		const slug = firstPostSlug(root);
		for (const route of Object.keys(budget.routes)) {
			const concrete = route === "/posts/*" ? `/posts/${slug}` : route;
			const html = await fetchHtml(base, concrete);
			const measure = measureRoute(route, html, dir, assets);
			measures.push(measure);
			violations.push(
				...checkRoute(measure, budget),
				...checkGraphCoversRoute(measure, graph),
				...checkDevCode(dir, measure.files, budget.forbidden),
			);
		}
	}

	if (measureOnly || suggest) {
		const maxOf = (kind: Asset["kind"]): number =>
			Math.max(
				0,
				...graph.map((f) => (assets.get(f)?.kind === kind ? (assets.get(f)?.gzip ?? 0) : 0)),
			);
		if (suggest) {
			const h = budget.headroom;
			const routes: Budget["routes"] = {};
			for (const m of measures) {
				routes[m.route] = {
					jsGzip: withHeadroom(m.jsGzip, h),
					cssGzip: withHeadroom(m.cssGzip, h),
					fontsRaw: withHeadroom(m.fontsRaw, h),
					requests: Math.ceil(m.requests * (1 + h)),
				};
			}
			const next: Budget = {
				headroom: h,
				chunk: { jsGzip: withHeadroom(maxOf("js"), h), cssGzip: withHeadroom(maxOf("css"), h) },
				site: {
					jsGzip: withHeadroom(sumGzip(graph, assets, "js"), h),
					cssGzip: withHeadroom(sumGzip(graph, assets, "css"), h),
				},
				routes: measures.length > 0 ? routes : budget.routes,
				forbidden: budget.forbidden,
			};
			log(JSON.stringify(next, null, "\t"));
			return 0;
		}
		log(
			JSON.stringify(
				{
					assets: assets.size,
					graphFiles: graph.length,
					lazyFiles: lazy.length,
					chunkMaxJsGzip: maxOf("js"),
					chunkMaxCssGzip: maxOf("css"),
					siteJsGzip: sumGzip(graph, assets, "js"),
					siteCssGzip: sumGzip(graph, assets, "css"),
					routes: measures.map(({ files: _files, missing: _missing, ...rest }) => rest),
				},
				null,
				2,
			),
		);
		return 0;
	}

	log(`check:bundle ${assets.size} assets, site graph ${graph.length} files (${lazy.length} lazy)`);
	log(
		`  site JS ${sumGzip(graph, assets, "js")} B gzip, CSS ${sumGzip(graph, assets, "css")} B gzip${
			base
				? `, ${measures.length} routes crawled from ${base}`
				: ", routes not crawled (pass --url or BUNDLE_URL)"
		}`,
	);
	for (const v of violations) {
		process.stderr.write(`  FAIL [${v.rule}] ${v.message}\n`);
	}
	return violations.length > 0 ? 1 : 0;
}

if (import.meta.main) {
	process.exit(await main());
}
