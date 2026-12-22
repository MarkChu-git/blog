import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PurgeCSS } from "purgecss";
import type { Plugin } from "vite-plus";

const LIBRARY = fileURLToPath(new URL("../node_modules/@astryxdesign/core/dist", import.meta.url));
/** Where the site's own code imports components of the library. */
const SITE = ["src", "plugins"];

/** A class that StyleX made, such as `x1n2onr6`. Everything else in the stylesheet is kept. */
const NOT_AN_ATOM = /^(?!x[0-9a-z]{4,}$)/u;

const read = (file: string) => readFileSync(file, "utf8");

/** The parts of the library that the site's source names, e.g. "Button" or "theme". */
function importedParts(): Set<string> {
	const files = SITE.flatMap((dir) =>
		readdirSync(dir, { recursive: true, encoding: "utf8" })
			.filter((file) => /\.(?:astro|tsx?)$/u.test(file) && !file.includes("node_modules"))
			.map((file) => path.join(dir, file)),
	);
	return new Set(
		files.flatMap((file) =>
			[...read(file).matchAll(/["']@astryxdesign\/core\/(?<part>[\w./-]+)["']/gu)].map(
				(m) => m.groups?.part ?? "",
			),
		),
	);
}

/** Every module of the library those parts lead to. */
export function usedModules(parts: Iterable<string> = importedParts()): string[] {
	const seen = new Set<string>();
	const queue = [...parts].flatMap((part) => [
		path.join(LIBRARY, `${part}.js`),
		path.join(LIBRARY, part, "index.js"),
	]);
	for (let file = queue.pop(); file; file = queue.pop()) {
		if (seen.has(file) || !file.endsWith(".js") || !existsSync(file)) {
			continue;
		}
		seen.add(file);
		for (const m of read(file).matchAll(/(?:from|import)\s*\(?["'](?<to>\.[^"']+)["']/gu)) {
			queue.push(path.resolve(path.dirname(file), m.groups?.to ?? ""));
		}
	}
	return [...seen];
}

export async function purgeAstryx(css: string, modules = usedModules()): Promise<string> {
	const [result] = await new PurgeCSS().purge({
		content: modules.map((file) => ({ raw: read(file), extension: "js" })),
		css: [{ raw: css }],
		defaultExtractor: (code) => code.match(/[\w-]+/gu) ?? [],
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
			handler: async (code) => ({ code: await purgeAstryx(code), map: null }),
		},
	};
}
