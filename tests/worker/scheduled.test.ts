import { setTimeout as sleep } from "node:timers/promises";

import { EmDashWorker, createScheduledHandler } from "@emdash-cms/cloudflare/worker";
import {
	createExecutionContext,
	createScheduledController,
	waitOnExecutionContext,
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vite-plus/test";

import SiteWorker from "../../src/worker";
import { scheduler } from "./stubs/emdash-middleware";

const APP_KEY = Symbol.for("@emdash-cms/cloudflare:astro-app");
const CACHE_PROVIDER_KEY = Symbol.for("@emdash-cms/cloudflare:cache-provider");
const globals = globalThis as unknown as Record<symbol, unknown>;

/** The handler as the runtime calls it: on a new instance of the default export. */
const onSite: ExportedHandlerScheduledHandler = (controller, _env, ctx) =>
	new SiteWorker(ctx, env).scheduled(controller);

type Invalidate = (input: { tags: string[] }) => Promise<void>;

/** Installs an Astro app whose manifest hands back a cache provider that records invalidations. */
function installCacheProvider(options: { invalidate?: Invalidate; factoryCalls?: unknown[] } = {}) {
	const invalidations: string[][] = [];
	const provider = {
		invalidate: (input: { tags: string[] }) => {
			invalidations.push(input.tags);
			return options.invalidate?.(input) ?? Promise.resolve();
		},
	};
	globals[APP_KEY] = {
		manifest: {
			cacheConfig: { options: { zone: "test" } },
			cacheProvider: () =>
				Promise.resolve({
					default: (factoryOptions: unknown) => {
						options.factoryCalls?.push(factoryOptions);
						return provider;
					},
				}),
		},
	};
	return invalidations;
}

async function runScheduled(handler: ExportedHandlerScheduledHandler = onSite, cron = "* * * * *") {
	const ctx = createExecutionContext();
	const controller = createScheduledController({ scheduledTime: Date.now(), cron });
	const returned = handler(controller, env, ctx);
	await waitOnExecutionContext(ctx);
	return returned;
}

let logSpy: MockInstance<typeof console.log>;
let warnSpy: MockInstance<typeof console.warn>;
let errorSpy: MockInstance<typeof console.error>;

beforeEach(() => {
	scheduler.calls.length = 0;
	scheduler.impl = () => Promise.resolve({ published: [] });
	Reflect.deleteProperty(globals, APP_KEY);
	Reflect.deleteProperty(globals, CACHE_PROVIDER_KEY);
	logSpy = vi.spyOn(console, "log").mockReturnValue();
	warnSpy = vi.spyOn(console, "warn").mockReturnValue();
	errorSpy = vi.spyOn(console, "error").mockReturnValue();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("scheduled handler wiring", () => {
	it("runs EmDash's scheduled tasks once per invocation", async () => {
		await runScheduled();
		expect(scheduler.calls).toHaveLength(1);
	});

	it("asks for content due within just over a trigger interval, so it goes live on time", async () => {
		await runScheduled();
		expect(scheduler.calls[0]?.publishUpcomingWithinMs).toBe(70_000);
		expect(scheduler.calls[0]?.publishUpcomingWithinMs).toBeGreaterThan(60_000);
	});

	it("returns synchronously and keeps working through waitUntil", async () => {
		let finished = false;
		scheduler.impl = async () => {
			await sleep(20);
			finished = true;
			return { published: [] };
		};
		const ctx = createExecutionContext();
		const controller = createScheduledController({ scheduledTime: Date.now(), cron: "* * * * *" });
		const returned = new SiteWorker(ctx, env).scheduled(controller);
		expect(returned).toBeUndefined();
		expect(finished).toBe(false);
		await waitOnExecutionContext(ctx);
		expect(finished).toBe(true);
	});

	it("provides all three callbacks EmDash needs", async () => {
		await runScheduled();
		const run = scheduler.calls[0];
		expect(run?.onPublished).toBeTypeOf("function");
		expect(run?.invalidateContentCache).toBeTypeOf("function");
	});

	it("handles several overlapping invocations", async () => {
		await Promise.all(Array.from({ length: 5 }, () => runScheduled()));
		expect(scheduler.calls).toHaveLength(5);
	});
});

describe("logging", () => {
	it("stays silent when nothing was published", async () => {
		await runScheduled();
		expect(logSpy).not.toHaveBeenCalled();
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it("reports how many items went live", async () => {
		scheduler.impl = () =>
			Promise.resolve({
				published: [
					{ collection: "posts", id: "a" },
					{ collection: "posts", id: "b" },
				],
			});
		await runScheduled();
		expect(logSpy).toHaveBeenCalledWith("[scheduled] Published 2 scheduled item(s)");
	});

	it("logs a failure instead of throwing, so one bad run does not poison the trigger", async () => {
		const failure = new Error("database is locked");
		scheduler.impl = () => Promise.reject(failure);
		await expect(runScheduled()).resolves.toBeUndefined();
		expect(errorSpy).toHaveBeenCalledWith("[scheduled] runScheduledTasks failed:", failure);
	});

	it("recovers on the next run after a failure", async () => {
		scheduler.impl = () => Promise.reject(new Error("first fails"));
		await runScheduled();
		scheduler.impl = () => Promise.resolve({ published: [{ collection: "posts", id: "z" }] });
		await runScheduled();
		expect(logSpy).toHaveBeenCalledWith("[scheduled] Published 1 scheduled item(s)");
	});
});

describe("cache invalidation after publishing", () => {
	it("invalidates the collection and the entry id of every published item", async () => {
		const invalidations = installCacheProvider();
		scheduler.impl = async (run) => {
			const published = [{ collection: "posts", id: "p1" }];
			await run.onPublished(published);
			return { published };
		};
		await runScheduled();
		expect(invalidations).toStrictEqual([["posts", "p1"]]);
	});

	it("de-duplicates tags across items in the same collection", async () => {
		const invalidations = installCacheProvider();
		scheduler.impl = async (run) => {
			const published = [
				{ collection: "posts", id: "a" },
				{ collection: "posts", id: "b" },
				{ collection: "notes", id: "a" },
			];
			await run.onPublished(published);
			return { published };
		};
		await runScheduled();
		expect(invalidations).toHaveLength(1);
		expect(invalidations[0]).toStrictEqual(["posts", "a", "b", "notes"]);
	});

	it("does not even load the cache provider when nothing was published", async () => {
		const factoryCalls: unknown[] = [];
		installCacheProvider({ factoryCalls });
		scheduler.impl = async (run) => {
			await run.onPublished([]);
			return { published: [] };
		};
		await runScheduled();
		expect(factoryCalls).toHaveLength(0);
	});

	it("passes explicit tag lists from invalidateContentCache straight through", async () => {
		const invalidations = installCacheProvider();
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["x", "y"]);
			return { published: [] };
		};
		await runScheduled();
		expect(invalidations).toStrictEqual([["x", "y"]]);
	});

	it("ignores an empty tag list", async () => {
		const invalidations = installCacheProvider();
		scheduler.impl = async (run) => {
			await run.invalidateContentCache([]);
			return { published: [] };
		};
		await runScheduled();
		expect(invalidations).toStrictEqual([]);
	});

	it("builds the provider once and reuses it across runs", async () => {
		const factoryCalls: unknown[] = [];
		const invalidations = installCacheProvider({ factoryCalls });
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["t"]);
			return { published: [] };
		};
		await runScheduled();
		await runScheduled();
		await runScheduled();
		expect(factoryCalls).toHaveLength(1);
		expect(invalidations).toHaveLength(3);
	});

	it("hands the provider the cache options from the Astro manifest", async () => {
		const factoryCalls: unknown[] = [];
		installCacheProvider({ factoryCalls });
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["t"]);
			return { published: [] };
		};
		await runScheduled();
		expect(factoryCalls).toStrictEqual([{ zone: "test" }]);
	});

	it("does nothing when the site configures no cache provider", async () => {
		globals[APP_KEY] = { manifest: {} };
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["t"]);
			return { published: [] };
		};
		await runScheduled();
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it("logs a provider that rejects, without failing the trigger", async () => {
		installCacheProvider({ invalidate: () => Promise.reject(new Error("purge denied")) });
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["t"]);
			return { published: [] };
		};
		await expect(runScheduled()).resolves.toBeUndefined();
		const errorCount = errorSpy.mock.calls.length;
		expect(errorCount).toBe(1);
		expect(String((errorSpy.mock.calls[0] as unknown[])[1])).toContain("purge denied");
	});

	it("forgets a provider that failed to load so the next run can retry", async () => {
		let attempts = 0;
		const invalidations: string[][] = [];
		globals[APP_KEY] = {
			manifest: {
				cacheProvider: () => {
					attempts += 1;
					if (attempts === 1) {
						return Promise.reject(new Error("cold start failure"));
					}
					return Promise.resolve({
						default: () => ({
							invalidate: (input: { tags: string[] }) => {
								invalidations.push(input.tags);
								return Promise.resolve();
							},
						}),
					});
				},
			},
		};
		scheduler.impl = async (run) => {
			await run.invalidateContentCache(["t"]);
			return { published: [] };
		};
		await runScheduled();
		const errorCount = errorSpy.mock.calls.length;
		expect(errorCount).toBe(1);
		await runScheduled();
		expect(invalidations).toStrictEqual([["t"]]);
		expect(attempts).toBe(2);
	});
});

describe("createScheduledHandler options", () => {
	it("runs when the cron matches the configured expression", async () => {
		await runScheduled(createScheduledHandler({ generalCron: "*/5 * * * *" }), "*/5 * * * *");
		expect(scheduler.calls).toHaveLength(1);
	});

	it("trims whitespace around the configured expression", async () => {
		await runScheduled(createScheduledHandler({ generalCron: "  0 * * * *  " }), "0 * * * *");
		expect(scheduler.calls).toHaveLength(1);
	});

	it("ignores and warns about a cron it was not configured for", async () => {
		await runScheduled(createScheduledHandler({ generalCron: "0 * * * *" }), "* * * * *");
		expect(scheduler.calls).toHaveLength(0);
		expect(warnSpy).toHaveBeenCalledWith(
			"[scheduled] Ignoring unexpected Cron expression: * * * * *",
		);
	});

	it("runs for any cron when none is configured", async () => {
		await runScheduled(createScheduledHandler(), "17 3 * * 1");
		expect(scheduler.calls).toHaveLength(1);
	});

	it.each(["", "   "])(
		"refuses an empty configured expression (%j) at construction",
		(generalCron) => {
			expect(() => createScheduledHandler({ generalCron })).toThrow(/non-empty/u);
		},
	);
});

describe("emDashWorker entrypoint", () => {
	it("invalidates tags through the cache provider over RPC", async () => {
		const invalidations = installCacheProvider();
		const entrypoint = new EmDashWorker(createExecutionContext(), env);
		await entrypoint.emdashInvalidateCache(["a", "b"]);
		expect(invalidations).toStrictEqual([["a", "b"]]);
	});

	it("skips the provider for an empty tag list", async () => {
		const factoryCalls: unknown[] = [];
		installCacheProvider({ factoryCalls });
		const entrypoint = new EmDashWorker(createExecutionContext(), env);
		await entrypoint.emdashInvalidateCache([]);
		expect(factoryCalls).toHaveLength(0);
	});

	it("serves requests through the Astro handler", async () => {
		const entrypoint = new EmDashWorker(createExecutionContext(), env);
		const res = await entrypoint.fetch(new Request("https://site.test/posts"));
		await expect(res.text()).resolves.toBe("astro:/posts");
	});
});
