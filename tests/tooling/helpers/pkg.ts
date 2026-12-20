import { readFileSync } from "node:fs";

import { fromRoot } from "./paths";

export interface PackageJson {
	name: string;
	version: string;
	private?: boolean;
	type?: string;
	scripts: Record<string, string>;
	dependencies: Record<string, string>;
	devDependencies: Record<string, string>;
	overrides?: Record<string, string>;
	packageManager?: string;
	trustedDependencies?: string[];
}

export function readJson(relative: string): unknown {
	return JSON.parse(readFileSync(fromRoot(relative), "utf8"));
}

export const PKG = readJson("package.json") as PackageJson;

export const ALL_DEPENDENCIES: [string, string][] = [
	...Object.entries(PKG.dependencies),
	...Object.entries(PKG.devDependencies),
];

export const ALL_DEPENDENCY_NAMES = ALL_DEPENDENCIES.map(([name]) => name);
