import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { PurgeCSS } from "purgecss";
import { build, type Plugin } from "vite-plus";

/** Where the site's own code imports components of the library. */
const SITE = "src";
const ENTRY = "the-parts-in-use";

/** A class that StyleX made, such as `x1n2onr6`. Everything else in the stylesheet is kept. */
const NOT_AN_ATOM = /^(?!x[0-9a-z]{4,}$)/u;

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
	});
	return result.css;
}

/**
 * Astryx ships one stylesheet for all of its components, and the browser waits for it before it
 * shows anything. In a build, only the rules of the components this site imports (and of what those
 * import) stay in it.
 */
export function astryxCss(): Plugin {
	return {
		name: "astryx-css",
		apply: "build",
		enforce: "pre",
		transform: {
			filter: { id: /@astryxdesign\/core\/dist\/astryx\.css$/u },
			handler: async (code) => ({ code: await purgeAstryx(code, await usedCode()), map: null }),
		},
	};
}
