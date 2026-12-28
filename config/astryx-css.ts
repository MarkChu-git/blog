import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { PurgeCSS } from "purgecss";
import { build, type Plugin } from "vite-plus";

/** Where the site's own code imports components of the library. */
const SITE = "src";
const ENTRY = "the-parts-in-use";

/** A class that StyleX made, such as `x1n2onr6`. Everything else in the stylesheet is kept. */
const NOT_AN_ATOM = /^(?!x[0-9a-z]{4,}$)/u;

/** The other theme for a piece of a page (`MediaTheme`), which no page here has. */
const OTHER_THEME = /[^{}]*\[data-astryx-media[^{}]*\{[^{}]*\}/gu;
const DECLARED = /(?<=[{;\s])(?<name>--[\w-]+)\s*:(?<value>[^;{}]*)(?:;|(?=\}))/gu;

const usesIn = (css: string) =>
	[...css.matchAll(/var\(\s*(--[\w-]+)/gu)].map(([, name = ""]) => name);

/** The variables somebody asks for in these stylesheets and scripts, and those they are made of. */
export function variablesIn(texts: string[]): Set<string> {
	const madeOf = new Map<string, string[]>();
	const wanted = texts.flatMap((text) =>
		usesIn(
			text.replaceAll(DECLARED, (_, name: string, value: string) => {
				madeOf.set(name, [...(madeOf.get(name) ?? []), ...usesIn(value)]);
				return "";
			}),
		),
	);
	const used = new Set<string>();
	for (let name = wanted.pop(); name !== undefined; name = wanted.pop()) {
		if (!used.has(name)) {
			used.add(name);
			wanted.push(...(madeOf.get(name) ?? []));
		}
	}
	return used;
}

/**
 * Leaves out the variables nobody asks for: the library has some for charts, chats and the like. A
 * rule of a class that says nothing else stays, so that a class on an element always has one, and a
 * class without a rule is known to be a mistake (tests/tooling/bundle.test.ts).
 */
export const withoutUnused = (css: string, used: Set<string>): string =>
	css.replaceAll(OTHER_THEME, "").replaceAll(/[^{}]*\{[^{}]*\}/gu, (rule) => {
		const cut = rule.replaceAll(DECLARED, (all: string, name: string) =>
			used.has(name) ? all : "",
		);
		return /\{\s*\}/u.test(cut) && !rule.includes(":root") ? rule : cut;
	});

/**
 * Leaves out what the theme only says again: a variable that has the same value in the library, on
 * the same element, for the theme is on `<html>` (Base.astro).
 */
export function withoutRepeats(theme: string, library: string): string {
	const defaults = new Map<string, string>();
	for (const [rule] of library.matchAll(/:root[^{}]*\{[^{}]*\}/gu)) {
		for (const [, name = "", value = ""] of rule.matchAll(DECLARED)) {
			defaults.set(name, value.trim());
		}
	}
	const isOwn = new Set(
		[...theme.matchAll(DECLARED)]
			.filter(([, name = "", value = ""]) => defaults.get(name) !== value.trim())
			.map(([, name]) => name),
	);
	return theme.replaceAll(DECLARED, (all: string, name: string) => (isOwn.has(name) ? all : ""));
}

/** What the site's source imports from the library, e.g. `import { Button } from "…/core/Button"`. */
function importsOfSite(): string[] {
	return readdirSync(SITE, { recursive: true, encoding: "utf8" })
		.filter((file) => /\.(?:astro|tsx?)$/u.test(file))
		.flatMap((file) =>
			[
				...readFileSync(path.join(SITE, file), "utf8").matchAll(
					/^import \{(?<names>[^}]*)\} from ["'](?<from>@astryxdesign\/core\/[\w./-]+)["']/gmu,
				),
			].flatMap((m) =>
				(m.groups?.names.replaceAll(/\btype \w+|\bas \w+/gu, "").match(/\w+/gu) ?? []).map(
					(name) => `export { ${name} } from "${m.groups?.from ?? ""}";`,
				),
			),
		);
}

/**
 * The code of the library behind those imports. The bundler puts it together, and it leaves out
 * what is only exported beside them: one component's own module leads to half of the library.
 */
export async function usedCode(imports: string[] = importsOfSite()): Promise<string> {
	const built = await build({
		configFile: false,
		logLevel: "error",
		plugins: [
			{
				name: ENTRY,
				resolveId: (id) => (id.endsWith(ENTRY) ? ENTRY : undefined),
				load: (id) => (id === ENTRY ? [...new Set(imports)].join("\n") : undefined),
			},
		],
		build: {
			write: false,
			minify: false,
			lib: { entry: ENTRY, formats: ["es"] },
			rolldownOptions: { external: /^react/u },
		},
	});
	return [built]
		.flat()
		.flatMap((result) => ("output" in result ? result.output : []))
		.map((file) => (file.type === "chunk" ? file.code : ""))
		.join("\n");
}

export async function purgeAstryx(css: string, code: string): Promise<string> {
	const [result] = await new PurgeCSS().purge({
		content: [{ raw: code, extension: "js" }],
		css: [{ raw: css }],
		defaultExtractor: (text) => text.match(/[\w-]+/gu) ?? [],
		safelist: [NOT_AN_ATOM],
		keyframes: true,
	});
	return result.css;
}

function lazily<T>(make: () => Promise<T>): () => Promise<T> {
	let made: Promise<T> | undefined;
	return () => (made ??= make());
}

const LIBRARY = "node_modules/@astryxdesign/core/dist/astryx.css";
const THEME = "src/ui/theme/cat.css";

/** The library's stylesheet as this site needs it, and which variables that is. */
export async function cutAstryx(): Promise<{ css: string; used: Set<string> }> {
	const code = await usedCode();
	const purged = await purgeAstryx(readFileSync(LIBRARY, "utf8"), code);
	const css = purged.replaceAll(OTHER_THEME, "");
	const theme = readFileSync(THEME, "utf8").replaceAll(OTHER_THEME, "");
	const reset = readFileSync("node_modules/@astryxdesign/core/src/reset.css", "utf8");
	const site = readdirSync(SITE, { recursive: true, encoding: "utf8" })
		.filter(
			(file) => /\.(?:astro|css|tsx?)$/u.test(file) && !path.join(SITE, file).startsWith(THEME),
		)
		.map((file) => readFileSync(path.join(SITE, file), "utf8"));
	const used = variablesIn([css, theme, reset, code, ...site]);
	// The site's own code may also name one without `var()`: to set it, or in StyleX.
	for (const [name] of site.join("\n").matchAll(/--[\w-]+/gu)) {
		used.add(name);
	}
	// How long things take is read by the library's scripts, from names they put together.
	for (const [name] of css.matchAll(/--(?:duration|ease|_astryx-motion)-[\w-]+/gu)) {
		used.add(name);
	}
	return { css: withoutUnused(css, used), used };
}

/**
 * Astryx ships one stylesheet for all of its components, and the browser waits for it before it
 * shows anything. In a build, only the rules of the components this site imports (and of what those
 * import) stay in it, and in the theme only what those rules ask for.
 */
export function astryxCss(): Plugin {
	const cut = lazily(cutAstryx);
	return {
		name: "astryx-css",
		apply: "build",
		enforce: "pre",
		transform: {
			filter: { id: /@astryxdesign\/core\/dist\/astryx\.css$|\/theme\/cat\.css$/u },
			handler: async (code, id) => {
				const { css, used } = await cut();
				const isLibrary = id.endsWith("/astryx.css");
				return {
					code: isLibrary ? css : withoutRepeats(withoutUnused(code, used), css),
					map: null,
				};
			},
		},
	};
}
