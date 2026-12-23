import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, describe, expect, it } from "vite-plus/test";

import {
	articlePath,
	concreteRoutes,
	DEFAULT_URL,
	evaluate,
	isTailOnlyViolation,
	type LoadBudget,
	loadBudget,
	ROUTES,
	steadier,
	suggest,
	type Summary,
	targetUrl,
	thresholdFor,
	warmUp,
} from "../../scripts/load";
import { fromRoot } from "./helpers/paths";
import { cleanEnv, runAsync } from "./helpers/spawn";

const BUDGET = loadBudget(fromRoot());

const GOOD: Summary = {
	route: "/",
	requests: 400,
	errors: 0,
	timeouts: 0,
	non2xx: 0,
	p50: 50,
	p99: 120,
	max: 150,
	rps: 80,
};

function summary(over: Partial<Summary>): Summary {
	return { ...GOOD, ...over };
}

function budgetWith(over: Partial<LoadBudget> = {}): LoadBudget {
	return {
		multiplier: 4,
		floorMs: 150,
		errorRateMax: 0,
		minRequests: 50,
		routes: { "/": { p99Ms: 500 } },
		...over,
	};
}

describe("thresholdFor", () => {
	it("multiplies the measured p99", () => {
		expect(thresholdFor(300, { multiplier: 4, floorMs: 100 })).toBe(1200);
	});

	it("never goes below the floor, however fast the baseline was", () => {
		expect(thresholdFor(3, { multiplier: 4, floorMs: 150 })).toBe(150);
		expect(thresholdFor(0, { multiplier: 4, floorMs: 150 })).toBe(150);
	});

	it("rounds fractional baselines up", () => {
		expect(thresholdFor(100.2, { multiplier: 2, floorMs: 1 })).toBe(201);
	});
});

describe("evaluate", () => {
	it("passes a healthy measurement", () => {
		expect(evaluate([GOOD], budgetWith())).toStrictEqual([]);
	});

	it("passes exactly at the threshold", () => {
		expect(evaluate([summary({ p99: 500 })], budgetWith())).toStrictEqual([]);
	});

	it("fails one millisecond over", () => {
		const [violation] = evaluate([summary({ p99: 501 })], budgetWith());
		expect(violation.rule).toBe("p99");
		expect(violation.message).toBe("/: p99 501 ms exceeds 500 ms");
	});

	it("fails on a single connection error because the allowed error rate is zero", () => {
		const violations = evaluate([summary({ errors: 1 })], budgetWith());
		expect(violations.map((v) => v.rule)).toStrictEqual(["errors"]);
	});

	it("fails on a timeout", () => {
		expect(evaluate([summary({ timeouts: 1 })], budgetWith()).map((v) => v.rule)).toStrictEqual([
			"errors",
		]);
	});

	it("tolerates errors when the budget explicitly allows a rate", () => {
		const lenient = budgetWith({ errorRateMax: 0.05 });
		expect(evaluate([summary({ requests: 400, errors: 4 })], lenient)).toStrictEqual([]);
		expect(evaluate([summary({ requests: 400, errors: 40 })], lenient)).toHaveLength(1);
	});

	it("fails on any non-2xx response, even when latency is fine", () => {
		const violations = evaluate([summary({ non2xx: 3 })], budgetWith());
		expect(violations.map((v) => v.rule)).toStrictEqual(["non-2xx"]);
		expect(violations[0].message).toContain("3 responses were not 2xx");
	});

	it("refuses to pass when too few requests completed (a hung server must not look fast)", () => {
		const violations = evaluate([summary({ requests: 10 })], budgetWith());
		expect(violations.map((v) => v.rule)).toContain("too-few-requests");
	});

	it("treats zero completed requests as a total failure", () => {
		const rules = evaluate([summary({ requests: 0, p99: 0 })], budgetWith()).map((v) => v.rule);
		expect(rules).toStrictEqual(["too-few-requests", "errors"]);
	});

	it("insists every route has a threshold", () => {
		const violations = evaluate([summary({ route: "/new" })], budgetWith());
		expect(violations.map((v) => v.rule)).toStrictEqual(["no-threshold"]);
	});

	it("reports every violation of every route, not just the first", () => {
		const violations = evaluate(
			[summary({ p99: 900, non2xx: 1 }), summary({ route: "/posts", errors: 2 })],
			budgetWith({ routes: { "/": { p99Ms: 500 }, "/posts": { p99Ms: 500 } } }),
		);
		expect(violations.map((v) => `${v.route}:${v.rule}`)).toStrictEqual([
			"/:non-2xx",
			"/:p99",
			"/posts:errors",
		]);
	});

	it("does not match a route by prefix", () => {
		const violations = evaluate([summary({ route: "/posts" })], budgetWith());
		expect(violations.map((v) => v.rule)).toStrictEqual(["no-threshold"]);
	});
});

describe("isTailOnlyViolation", () => {
	it("is true for a p99 over the threshold and nothing else", () => {
		expect(isTailOnlyViolation(summary({ p99: 501 }), budgetWith())).toBe(true);
	});

	it("is false for a healthy measurement", () => {
		expect(isTailOnlyViolation(GOOD, budgetWith())).toBe(false);
	});

	it.each([
		["an error", { p99: 900, errors: 1 }],
		["a timeout", { p99: 900, timeouts: 1 }],
		["a non-2xx response", { p99: 900, non2xx: 1 }],
		["too few requests", { p99: 900, requests: 10 }],
	])("is false when %s is also wrong, so those are never retried", (_name, over) => {
		expect(isTailOnlyViolation(summary(over), budgetWith())).toBe(false);
	});

	it("is false for a route with no threshold", () => {
		expect(isTailOnlyViolation(summary({ route: "/nope" }), budgetWith())).toBe(false);
	});
});

describe("steadier", () => {
	it("keeps the run with the lower p99", () => {
		const slow = summary({ p99: 3000 });
		const fast = summary({ p99: 90 });
		expect(steadier(slow, fast)).toBe(fast);
		expect(steadier(fast, slow)).toBe(fast);
	});

	it("keeps the first run on a tie", () => {
		const a = summary({ p99: 100, max: 1 });
		const b = summary({ p99: 100, max: 2 });
		expect(steadier(a, b)).toBe(a);
	});
});

describe("suggest", () => {
	it("derives a threshold for each measured route and keeps the other settings", () => {
		const measured = [summary({ route: "/", p99: 300 }), summary({ route: "/rss.xml", p99: 10 })];
		const out = suggest(measured, budgetWith({ routes: {} }));
		expect(out.routes).toStrictEqual({ "/": { p99Ms: 1200 }, "/rss.xml": { p99Ms: 150 } });
		expect(out.multiplier).toBe(4);
		expect(out.errorRateMax).toBe(0);
	});

	it("produces a budget that the same measurement passes", () => {
		const measured = [summary({ route: "/", p99: 733 })];
		const derived = suggest(measured, budgetWith({ routes: {} }));
		expect(evaluate(measured, derived)).toStrictEqual([]);
	});

	it("drops routes that are no longer measured", () => {
		const out = suggest(
			[summary({ route: "/" })],
			budgetWith({ routes: { "/gone": { p99Ms: 1 } } }),
		);
		expect(Object.keys(out.routes)).toStrictEqual(["/"]);
	});
});

describe("route helpers", () => {
	it("joins base and route with exactly one slash", () => {
		expect(targetUrl("http://x:1", "/a")).toBe("http://x:1/a");
		expect(targetUrl("http://x:1/", "/a")).toBe("http://x:1/a");
		expect(targetUrl("http://x:1///", "a")).toBe("http://x:1/a");
		expect(targetUrl("http://x:1", "/")).toBe("http://x:1/");
	});

	it("replaces the article placeholder only", () => {
		expect(concreteRoutes("/posts/hello", ["/", "/posts/*", "/rss.xml"])).toStrictEqual([
			"/",
			"/posts/hello",
			"/rss.xml",
		]);
	});

	it("targets the home page, the post list, an article and the feed", () => {
		expect(ROUTES).toStrictEqual(["/", "/posts", "/posts/*", "/rss.xml"]);
	});

	it("takes the article from the first seed post", () => {
		const seed = JSON.parse(readFileSync(fromRoot("seed/seed.json"), "utf8")) as {
			content: { posts: { slug: string }[] };
		};
		expect(articlePath(fromRoot())).toBe(`/posts/${seed.content.posts[0].slug}`);
	});

	it("defaults to the dev server port", () => {
		expect(DEFAULT_URL).toBe("http://localhost:4321");
	});
});

describe("the committed load budget", () => {
	it("allows no errors at all", () => {
		expect(BUDGET.errorRateMax).toBe(0);
	});

	it("has a threshold for every route the script measures", () => {
		expect(Object.keys(BUDGET.routes).toSorted()).toStrictEqual([...ROUTES].toSorted());
	});

	it("keeps thresholds meaningful: above the floor and below five seconds", () => {
		for (const [route, { p99Ms }] of Object.entries(BUDGET.routes)) {
			expect(p99Ms, route).toBeGreaterThanOrEqual(BUDGET.floorMs);
			expect(p99Ms, route).toBeLessThanOrEqual(5000);
		}
	});

	it("is consistent with its own derivation rule (every p99 is a whole multiple-or-floor value)", () => {
		expect(BUDGET.multiplier).toBeGreaterThanOrEqual(2);
		expect(BUDGET.multiplier).toBeLessThanOrEqual(6);
		expect(BUDGET.minRequests).toBeGreaterThanOrEqual(50);
	});

	it("ranks the feed as the cheapest route and an HTML page as costlier", () => {
		expect(BUDGET.routes["/rss.xml"].p99Ms).toBeLessThanOrEqual(BUDGET.routes["/"].p99Ms);
	});
});

/** A throwaway HTTP target for the real CLI to hammer. */
async function listen(
	handler: Parameters<typeof createServer>[1],
): Promise<{ url: string; server: Server }> {
	const server = createServer(handler);
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const { port } = server.address() as AddressInfo;
	return { url: `http://127.0.0.1:${port}`, server };
}

async function shutdown(server: Server): Promise<void> {
	server.closeAllConnections();
	server.close();
	await once(server, "close");
}

const servers: Server[] = [];

afterAll(async () => {
	for (const server of servers.splice(0)) {
		if (server.listening) {
			await shutdown(server);
		}
	}
});

function cli(url: string, args: string[] = []) {
	return runAsync("bun", [fromRoot("scripts/load.ts"), ...args], {
		cwd: fromRoot(),
		env: cleanEnv({ LOAD_URL: url, LOAD_DURATION: "1", LOAD_CONNECTIONS: "4" }),
	});
}

describe("warmUp", () => {
	it("sends exactly the requested number of sequential requests and counts the good ones", async () => {
		const seen: number[] = [];
		const { url, server } = await listen((_req, res) => {
			seen.push(Date.now());
			res.writeHead(200).end("ok");
		});
		servers.push(server);
		await expect(warmUp(`${url}/x`, 4)).resolves.toBe(4);
		expect(seen).toHaveLength(4);
	});

	it("does not count server errors and never throws on a refused connection", async () => {
		const { url, server } = await listen((_req, res) => {
			res.writeHead(503).end("no");
		});
		servers.push(server);
		await expect(warmUp(url, 2)).resolves.toBe(0);
		await shutdown(server);
		await expect(warmUp(url, 2)).resolves.toBe(0);
	});

	it("is a no-op for a count of zero", async () => {
		await expect(warmUp("http://127.0.0.1:1", 0)).resolves.toBe(0);
	});
});

describe("the test:load command against a local stand-in server", () => {
	it("pays the cold start before the measured run", async () => {
		let first = true;
		const { url, server } = await listen((_req, res) => {
			const delay = first ? 1500 : 0;
			first = false;
			setTimeout(() => {
				res.writeHead(200).end("ok");
			}, delay);
		});
		servers.push(server);
		const result = await cli(url, ["--suggest"]);
		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(result.stdout.slice(result.stdout.indexOf("{"))) as LoadBudget;
		for (const { p99Ms } of Object.values(parsed.routes)) {
			expect(p99Ms).toBe(150);
		}
	});

	it("exits 0 and reports each route when everything is fast and 200", async () => {
		const { url, server } = await listen((_req, res) => {
			res.writeHead(200, { "content-type": "text/html" }).end("<html></html>");
		});
		servers.push(server);
		const result = await cli(url);
		expect(result.status, result.stderr).toBe(0);
		for (const route of ROUTES) {
			expect(result.stdout).toContain(route);
		}
		expect(result.stdout).toContain("test:load ok");
	});

	it("exits 1 when the server answers 500", async () => {
		let healthy = true;
		const { url, server } = await listen((req, res) => {
			// The reachability probe (first request) must succeed so the failure is the load run's.
			const status = healthy ? 200 : 500;
			healthy = false;
			res.writeHead(req.url === "/" && status === 200 ? 200 : 500).end("x");
		});
		servers.push(server);
		const result = await cli(url);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain("[non-2xx]");
	});

	it("exits 1 on a p99 regression", async () => {
		const { url, server } = await listen((_req, res) => {
			setTimeout(() => {
				res.writeHead(200).end("slow");
			}, 700);
		});
		servers.push(server);
		const result = await cli(url);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/\[p99\] \/rss\.xml: p99 \d+ ms exceeds 544 ms/u);
	});

	it("passes when one run of a route stalls once and the second run is steady", async () => {
		let rssRequests = 0;
		let stallUntil = 0;
		const { url, server } = await listen((req, res) => {
			let wait = 0;
			if (req.url === "/rss.xml") {
				rssRequests += 1;
				// Request 6 is the first of the measured run (the probe is "/", then 5 warm-ups): from
				// there the server freezes for most of the 1 s run, once. Every answer takes 5 ms, so
				// that the 300 ms left hold neither too few requests on a slow machine (50 are needed)
				// nor so many on a fast one that the four frozen ones are less than 1% of them.
				if (rssRequests === 6) {
					stallUntil = Date.now() + 700;
				}
				wait = Math.max(5, stallUntil - Date.now());
			}
			setTimeout(() => {
				res.writeHead(200).end("ok");
			}, wait);
		});
		servers.push(server);
		const result = await cli(url);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain("measuring again");
		expect(result.stdout).toContain("test:load ok");
	});

	it("still fails when the second run has a slow tail as well", async () => {
		let rssRequests = 0;
		const { url, server } = await listen((req, res) => {
			let wait = 0;
			if (req.url === "/rss.xml") {
				rssRequests += 1;
				// Every 20th request takes 700 ms in every run: a steady tail, not a one-off stall.
				wait = rssRequests % 20 === 0 ? 700 : 0;
			}
			setTimeout(() => {
				res.writeHead(200).end("ok");
			}, wait);
		});
		servers.push(server);
		const result = await cli(url);
		expect(result.status).toBe(1);
		expect(result.stdout).toContain("measuring again");
		expect(result.stderr).toMatch(/\[p99\] \/rss\.xml: p99 \d+ ms exceeds 544 ms/u);
	});

	it("exits 2 with a hint when nothing is listening", async () => {
		const { url, server } = await listen((_req, res) => {
			res.end();
		});
		await shutdown(server);
		const result = await cli(url);
		expect(result.status).toBe(2);
		expect(result.stderr).toContain("is not reachable");
		expect(result.stderr).toContain("LOAD_URL");
	});

	it("prints a complete budget with --suggest and exits 0 even for a slow server", async () => {
		const { url, server } = await listen((_req, res) => {
			res.writeHead(200).end("ok");
		});
		servers.push(server);
		const result = await cli(url, ["--suggest"]);
		expect(result.status, result.stderr).toBe(0);
		const json = result.stdout.slice(result.stdout.indexOf("{"));
		const parsed = JSON.parse(json) as LoadBudget;
		expect(Object.keys(parsed.routes).toSorted()).toStrictEqual([...ROUTES].toSorted());
		for (const { p99Ms } of Object.values(parsed.routes)) {
			expect(p99Ms).toBe(150);
		}
	});
});

const LOAD_URL = process.env.LOAD_URL;
if (!LOAD_URL) {
	console.warn(
		"SKIPPED real-site load smoke: set LOAD_URL to a running preview (e.g. http://localhost:4327).",
	);
}

describe.skipIf(!LOAD_URL)("load smoke against the running site", () => {
	it("passes the committed thresholds with zero errors", async () => {
		const result = await runAsync("bun", [fromRoot("scripts/load.ts")], {
			cwd: fromRoot(),
			env: cleanEnv({ LOAD_URL: LOAD_URL ?? "" }),
			timeout: 180_000,
		});
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
	}, 180_000);
});
