import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname;

export function readRepoFile(path: string): string {
	return readFileSync(resolve(ROOT, path), "utf8");
}

export interface PluginPackage {
	name: string;
	version: string;
	type?: string;
	private?: boolean;
	exports: Record<string, string>;
	peerDependencies?: Record<string, string>;
}

export function pluginPackage(): PluginPackage {
	return JSON.parse(readRepoFile("plugins/blog-blocks/package.json")) as PluginPackage;
}

/** Resolves `@local/blog-blocks[/sub]` through the package's own `exports` map. */
export function resolveExport(specifier: string): string | undefined {
	const pkg = pluginPackage();
	if (specifier !== pkg.name && !specifier.startsWith(`${pkg.name}/`)) {
		return undefined;
	}
	const subpath = specifier === pkg.name ? "." : `.${specifier.slice(pkg.name.length)}`;
	return pkg.exports[subpath];
}

export { ROOT };
