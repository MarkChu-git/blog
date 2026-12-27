import { readdirSync, readFileSync, statSync } from "node:fs";
import nodePath from "node:path";
import { fileURLToPath } from "node:url";

import { splitLocale } from "../../../src/i18n/locale";

export const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

export function read(rel: string): string {
	return readFileSync(nodePath.join(ROOT, rel), "utf8");
}

/** True when `href` (site-absolute) names a file that ships from `public/`, such as `/favicon.ico`. */
export function isPublicFile(href: string): boolean {
	const rel = (href.split(/[?#]/u)[0] ?? "").replace(/^\/+/u, "");
	if (rel === "" || rel.split("/").includes("..")) {
		return false;
	}
	return statSync(nodePath.join(ROOT, "public", rel), { throwIfNoEntry: false })?.isFile() ?? false;
}

/** Every file under `rel` (repo-relative, forward slashes, sorted) that `accept` keeps. */
export function walk(rel: string, accept: (file: string) => boolean = () => true): string[] {
	const out: string[] = [];
	const visit = (dir: string) => {
		for (const entry of readdirSync(nodePath.join(ROOT, dir), { withFileTypes: true })) {
			const path = `${dir}/${entry.name}`;
			if (entry.isDirectory()) {
				visit(path);
			} else if (accept(path)) {
				out.push(path);
			}
		}
	};
	visit(rel);
	return out
		.map((p) => nodePath.relative(ROOT, nodePath.join(ROOT, p)).replaceAll("\\", "/"))
		.toSorted();
}

export interface PageRoute {
	/** Repo-relative source file. */
	file: string;
	/** Route with `[param]` placeholders, e.g. `/posts/[slug]`. */
	pattern: string;
}

/** The URL pattern Astro derives from a file under `src/pages`. */
export function routeFromFile(file: string): string {
	const withoutRoot = file.replace(/^src\/pages\//u, "");
	const withoutExt = withoutRoot.replace(/\.(astro|ts|md|mdx)$/u, "");
	const route = `/${withoutExt}`.replace(/\/index$/u, "");
	return route === "" ? "/" : route;
}

export function pageRoutes(): PageRoute[] {
	return walk("src/pages", (f) => /\.(astro|ts|md|mdx)$/u.test(f)).map((file) => ({
		file,
		pattern: routeFromFile(file),
	}));
}

/**
 * Lowest-level URL normalisation shared by every link check: drops query, hash and a trailing
 * slash.
 */
export function normalisePath(href: string): string {
	const path = (href.split(/[?#]/u)[0] ?? "").replace(/(?<=.)\/+$/u, "");
	return path === "" ? "/" : path;
}

export function matchesPattern(pattern: string, path: string): boolean {
	const patternParts = pattern.split("/");
	const pathParts = path.split("/");
	if (patternParts.length !== pathParts.length) {
		return false;
	}
	return patternParts.every((part, i) =>
		/^\[.+\]$/u.test(part) ? Boolean(pathParts[i]) : part === pathParts[i],
	);
}

/** Whether `path` is served by a file in `src/pages`. */
export function resolvesToPage(path: string, routes: PageRoute[] = pageRoutes()): boolean {
	const normalised = normalisePath(path);
	// Every page is served a second time under /zh (astro.config.ts).
	const { path: page } = splitLocale(normalised);
	return routes.some(
		(r) => matchesPattern(r.pattern, normalised) || matchesPattern(r.pattern, page),
	);
}
