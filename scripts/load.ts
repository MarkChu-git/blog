/**
 * Load smoke test: hammer the main routes of a running site with autocannon and fail on any error
 * or a p99 latency above the committed threshold. It is a regression tripwire, not a capacity
 * benchmark: short run, a few connections.
 *
 * LOAD_URL=http://localhost:4321 bun scripts/load.ts run the gate (default URL shown) bun
 * scripts/load.ts --suggest measure and print thresholds (baseline x multiplier) LOAD_DURATION
 * seconds per route (default 5) LOAD_CONNECTIONS concurrent connections (default 8) LOAD_WARMUP
 * unmeasured sequential requests per route before it is measured (default 5)
 *
 * A route whose only problem is a p99 over its threshold is measured a second time, and the
 * steadier of the two runs counts. A one-off stall of the server (a garbage collection, a noisy
 * neighbour on a shared CI runner) hits one run; a real slowdown hits both. Errors and non-2xx
 * responses are never retried.
 *
 * Thresholds live in scripts/load-budget.json. Exit codes: 0 ok, 1 threshold violated, 2 the target
 * could not be reached or the config is invalid.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import autocannon from "autocannon";

export interface LoadBudget {
	multiplier: number;
	floorMs: number;
	errorRateMax: number;
	minRequests: number;
	routes: Record<string, { p99Ms: number }>;
}

export interface Summary {
	route: string;
	requests: number;
	errors: number;
	timeouts: number;
	non2xx: number;
	p50: number;
	p99: number;
	max: number;
	rps: number;
}

export interface LoadViolation {
	route: string;
	rule: "errors" | "non-2xx" | "p99" | "too-few-requests" | "no-threshold";
	message: string;
}

/** Routes under test. `/posts/*` is replaced by the first seed post. */
export const ROUTES = ["/", "/posts", "/posts/*", "/rss.xml"] as const;

/** Same `Accept` for warm-up and measured requests, so both hit the same cache variant. */
const ACCEPT = "text/html,application/xml";

export const DEFAULT_URL = "http://localhost:4321";

export function loadBudget(root: string): LoadBudget {
	const file = path.join(root, "scripts/load-budget.json");
	return JSON.parse(readFileSync(file, "utf8")) as LoadBudget;
}

/** First seed post slug, used as the article route. */
export function articlePath(root: string): string {
	const seed = JSON.parse(readFileSync(path.join(root, "seed/seed.json"), "utf8")) as {
		content: { posts: { slug: string }[] };
	};
	return `/posts/${seed.content.posts[0].slug}`;
}

/** Replace the `/posts/*` placeholder with a concrete article path. */
export function concreteRoutes(slugPath: string, routes: readonly string[] = ROUTES): string[] {
	return routes.map((route) => (route === "/posts/*" ? slugPath : route));
}

/** Join the base URL and a route without doubling or dropping slashes. */
export function targetUrl(base: string, route: string): string {
	return `${base.replace(/\/+$/u, "")}${route.startsWith("/") ? route : `/${route}`}`;
}

/** Reduce an autocannon result to the numbers the gate cares about. */
export function summarize(route: string, result: autocannon.Result): Summary {
	return {
		route,
		requests: result.requests.total,
		errors: result.errors,
		timeouts: result.timeouts,
		non2xx: result.non2xx,
		p50: result.latency.p50,
		p99: result.latency.p99,
		max: result.latency.max,
		rps: result.requests.average,
	};
}

/** P99 threshold derived from a measured baseline. */
export function thresholdFor(
	measuredP99: number,
	budget: Pick<LoadBudget, "multiplier" | "floorMs">,
): number {
	return Math.max(Math.ceil(measuredP99 * budget.multiplier), budget.floorMs);
}

/** Compare measurements with the budget. */
export function evaluate(summaries: Summary[], budget: LoadBudget): LoadViolation[] {
	const out: LoadViolation[] = [];
	for (const s of summaries) {
		if (s.requests < budget.minRequests) {
			out.push({
				route: s.route,
				rule: "too-few-requests",
				message: `${s.route}: only ${s.requests} requests completed (need at least ${budget.minRequests})`,
			});
		}
		const attempted = s.requests + s.errors;
		const rate = attempted === 0 ? 1 : (s.errors + s.timeouts) / attempted;
		if (rate > budget.errorRateMax) {
			out.push({
				route: s.route,
				rule: "errors",
				message: `${s.route}: error rate ${(rate * 100).toFixed(2)}% (${s.errors} errors, ${s.timeouts} timeouts) exceeds ${budget.errorRateMax * 100}%`,
			});
		}
		if (s.non2xx > 0) {
			out.push({
				route: s.route,
				rule: "non-2xx",
				message: `${s.route}: ${s.non2xx} responses were not 2xx`,
			});
		}
		const limit = Object.entries(budget.routes).find(([route]) => route === s.route)?.[1];
		if (!limit) {
			out.push({
				route: s.route,
				rule: "no-threshold",
				message: `${s.route}: no p99 threshold in scripts/load-budget.json (run bun run test:load:suggest)`,
			});
		} else if (s.p99 > limit.p99Ms) {
			out.push({
				route: s.route,
				rule: "p99",
				message: `${s.route}: p99 ${s.p99} ms exceeds ${limit.p99Ms} ms`,
			});
		}
	}
	return out;
}

/** True when the p99 is over its threshold and nothing else is wrong with the measurement. */
export function isTailOnlyViolation(s: Summary, budget: LoadBudget): boolean {
	const violations = evaluate([s], budget);
	return violations.length > 0 && violations.every((v) => v.rule === "p99");
}

/** The steadier of two measurements of the same route: the one with the lower p99. */
export function steadier(first: Summary, second: Summary): Summary {
	return second.p99 < first.p99 ? second : first;
}

/** Thresholds for every measured route, from a baseline. */
export function suggest(summaries: Summary[], budget: LoadBudget): LoadBudget {
	const routes: LoadBudget["routes"] = {};
	for (const s of summaries) {
		routes[s.route] = { p99Ms: thresholdFor(s.p99, budget) };
	}
	return { ...budget, routes };
}

function intFromEnv(name: string, fallback: number, min = 1): number {
	const value = Number(process.env[name] ?? fallback);
	return Number.isInteger(value) && value >= min ? value : fallback;
}

/**
 * Sequential requests that are not measured. The first hit on a route pays for module loading and
 * the first database read; the gate is about steady-state latency, so that cost is spent here.
 */
export async function warmUp(url: string, count: number): Promise<number> {
	let ok = 0;
	for (let i = 0; i < count; i += 1) {
		try {
			const res = await fetch(url, {
				headers: { accept: ACCEPT },
				signal: AbortSignal.timeout(30_000),
			});
			await res.arrayBuffer();
			if (res.status < 500) {
				ok += 1;
			}
		} catch {
			// A failed warm-up request is not a result; the measured run reports real errors.
		}
	}
	return ok;
}

async function measure(base: string, route: string, key: string): Promise<Summary> {
	await warmUp(targetUrl(base, key), intFromEnv("LOAD_WARMUP", 5, 0));
	const result = await autocannon({
		url: targetUrl(base, key),
		connections: intFromEnv("LOAD_CONNECTIONS", 8),
		duration: intFromEnv("LOAD_DURATION", 5),
		headers: { accept: ACCEPT },
	});
	return summarize(route, result);
}

function log(line: string): void {
	process.stdout.write(`${line}\n`);
}

async function reachable(base: string): Promise<boolean> {
	try {
		const res = await fetch(targetUrl(base, "/"), { signal: AbortSignal.timeout(10_000) });
		return res.status < 500;
	} catch {
		return false;
	}
}

async function main(): Promise<number> {
	const root = process.cwd();
	const base = process.env.LOAD_URL ?? DEFAULT_URL;
	const budget = loadBudget(root);
	if (!(await reachable(base))) {
		process.stderr.write(
			`test:load: ${base} is not reachable. Start a preview (bun run build && bunx astro preview) or set LOAD_URL.\n`,
		);
		return 2;
	}
	const article = articlePath(root);
	const summaries: Summary[] = [];
	for (const route of ROUTES) {
		const key = route === "/posts/*" ? article : route;
		let summary = await measure(base, route, key);
		if (!process.argv.includes("--suggest") && isTailOnlyViolation(summary, budget)) {
			log(
				`${route.padEnd(10)} p99 ${summary.p99} ms is over the threshold; measuring again to rule out a one-off stall`,
			);
			summary = steadier(summary, await measure(base, route, key));
		}
		summaries.push(summary);
		log(
			`${route.padEnd(10)} ${String(summary.requests).padStart(6)} req  ${summary.rps.toFixed(0).padStart(5)} rps  p50 ${summary.p50} ms  p99 ${summary.p99} ms  max ${summary.max} ms  errors ${summary.errors + summary.timeouts}  non2xx ${summary.non2xx}`,
		);
	}
	if (process.argv.includes("--suggest")) {
		log(JSON.stringify(suggest(summaries, budget), null, "\t"));
		return 0;
	}
	const violations = evaluate(summaries, budget);
	for (const v of violations) {
		process.stderr.write(`  FAIL [${v.rule}] ${v.message}\n`);
	}
	log(violations.length === 0 ? "test:load ok" : `test:load: ${violations.length} violation(s)`);
	return violations.length === 0 ? 0 : 1;
}

if (import.meta.main) {
	process.exitCode = await main();
}
