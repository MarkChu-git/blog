import { readdirSync, readFileSync, statSync } from "node:fs";
import nodePath from "node:path";
import { fileURLToPath } from "node:url";

import { splitLocale } from "../../../src/i18n/locale";
import type { PortableTextNode } from "./seed";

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

/** Routes EmDash itself injects (admin UI, API, media); they have no file in `src/pages`. */
export const INJECTED_PREFIXES = ["/_emdash/"];

export function isInjected(path: string): boolean {
	return INJECTED_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/** Whether `path` is served by a file in `src/pages` (or by EmDash itself). */
export function resolvesToPage(path: string, routes: PageRoute[] = pageRoutes()): boolean {
	const normalised = normalisePath(path);
	// Every page is served a second time under /zh (astro.config.ts).
	const { path: page } = splitLocale(normalised);
	return (
		isInjected(normalised) ||
		routes.some((r) => matchesPattern(r.pattern, normalised) || matchesPattern(r.pattern, page))
	);
}

/** Every string value stored under a `href`/`url` key, anywhere in a Portable Text tree. */
export function collectLinks(nodes: unknown): string[] {
	const links: string[] = [];
	const visit = (value: unknown) => {
		if (Array.isArray(value)) {
			for (const item of value) {
				visit(item);
			}
		} else if (typeof value === "object" && value !== null) {
			for (const [key, child] of Object.entries(value)) {
				if ((key === "href" || key === "url") && typeof child === "string") {
					links.push(child);
				} else {
					visit(child);
				}
			}
		}
	};
	visit(nodes);
	return links;
}

/** All nodes in a tree that carry `_type`, depth-first. */
export function collectNodes(nodes: unknown): PortableTextNode[] {
	const found: PortableTextNode[] = [];
	const visit = (value: unknown) => {
		if (Array.isArray(value)) {
			for (const item of value) {
				visit(item);
			}
		} else if (typeof value === "object" && value !== null) {
			if (typeof (value as { _type?: unknown })._type === "string") {
				found.push(value as PortableTextNode);
			}
			for (const child of Object.values(value)) {
				visit(child);
			}
		}
	};
	visit(nodes);
	return found;
}
