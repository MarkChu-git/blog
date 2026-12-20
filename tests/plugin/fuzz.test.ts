import { definePlugin } from "emdash";
import * as fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";

import { blogBlocksPlugin, createPlugin } from "../../plugins/blog-blocks/src/index";

const RUN = { numRuns: 200, seed: 20_260_101 };

/** Anything JSON can carry, nested a few levels deep. */
const json = fc.jsonValue({ maxDepth: 3 });

const call = blogBlocksPlugin as (...args: unknown[]) => ReturnType<typeof blogBlocksPlugin>;
const build = createPlugin as (...args: unknown[]) => ReturnType<typeof createPlugin>;

describe("plugin factories ignore stray arguments", () => {
	it("returns the same descriptor whatever options it is handed", () => {
		const baseline = blogBlocksPlugin();
		fc.assert(
			fc.property(fc.array(json, { maxLength: 4 }), (args) => {
				expect(call(...args)).toStrictEqual(baseline);
			}),
			RUN,
		);
	});

	it("returns the same definition whatever options it is handed", () => {
		const baseline = createPlugin();
		fc.assert(
			fc.property(fc.array(json, { maxLength: 4 }), (args) => {
				expect(build(...args)).toStrictEqual(baseline);
			}),
			RUN,
		);
	});

	it("never lets a prototype-pollution payload reach the result", () => {
		const payloads = [
			JSON.parse('{"__proto__": {"polluted": true}}'),
			JSON.parse('{"constructor": {"prototype": {"polluted": true}}}'),
		] as unknown[];
		for (const payload of payloads) {
			call(payload);
			build(payload);
		}
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
		expect(blogBlocksPlugin()).not.toHaveProperty("polluted");
	});
});

describe("descriptor serialisation", () => {
	it("round-trips through JSON unchanged for any JSON-valued options", () => {
		fc.assert(
			fc.property(fc.dictionary(fc.string(), json), (options) => {
				const descriptor = { ...blogBlocksPlugin(), options };
				expect(JSON.parse(JSON.stringify(descriptor))).toStrictEqual(descriptor);
			}),
			RUN,
		);
	});
});

describe("definePlugin id and version contract", () => {
	const SIMPLE = /^[a-z0-9-]+$/u;
	const SCOPED = /^@[a-z0-9-]+\/[a-z0-9-]+$/u;

	it("accepts an id exactly when it is a simple or scoped slug", () => {
		fc.assert(
			fc.property(fc.string({ minLength: 1, maxLength: 24 }), (id) => {
				const valid = SIMPLE.test(id) || SCOPED.test(id);
				const attempt = () => definePlugin({ id, version: "1.0.0" });
				if (valid) {
					expect(attempt().id).toBe(id);
				} else {
					expect(attempt).toThrow(/Invalid plugin id/u);
				}
			}),
			RUN,
		);
	});

	it("accepts the plugin's own id and any semver-shaped version", () => {
		fc.assert(
			fc.property(fc.nat(99), fc.nat(99), fc.nat(99), (major, minor, patch) => {
				const version = `${major}.${minor}.${patch}`;
				const plugin = definePlugin({ id: "blog-blocks", version });
				expect(plugin.version).toBe(version);
			}),
			RUN,
		);
	});

	it("rejects versions that are not semver", () => {
		fc.assert(
			fc.property(
				fc.string({ maxLength: 12 }).filter((v) => !/^\d+\.\d+\.\d+/u.test(v)),
				(version) => {
					expect(() => definePlugin({ id: "blog-blocks", version })).toThrow(/Invalid plugin version/u);
				},
			),
			RUN,
		);
	});

	it("keeps the editor definition valid when the same blocks are re-registered", () => {
		const { admin } = createPlugin();
		const again = definePlugin({
			id: "blog-blocks",
			version: "0.1.0",
			admin: { portableTextBlocks: admin.portableTextBlocks },
		});
		expect(again.admin.portableTextBlocks).toStrictEqual(admin.portableTextBlocks);
	});
});
