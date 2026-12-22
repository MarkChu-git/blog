import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import createDefault, { blogBlocksPlugin, createPlugin } from "../../plugins/blog-blocks/src/index";

interface Field {
	type: string;
	action_id: string;
	label: string;
	options?: { label: string; value: string }[];
}
interface Block {
	type: string;
	label: string;
	icon: string;
	description: string;
	fields: Field[];
}

const plugin = createPlugin();
const blocks = plugin.admin.portableTextBlocks as unknown as Block[];
const block = (type: string) => blocks.find((b) => b.type === type);
const options = (type: string, field: string) =>
	block(type)
		?.fields.find((f) => f.action_id === field)
		?.options?.map((o) => o.value);

const pkg = JSON.parse(readFileSync("plugins/blog-blocks/package.json", "utf8")) as {
	name: string;
	version: string;
};

describe("blogBlocksPlugin descriptor", () => {
	const descriptor = blogBlocksPlugin();

	it("points the entrypoint and components at this package", () => {
		expect(descriptor.entrypoint).toBe(pkg.name);
		expect(descriptor.componentsEntry).toBe(`${pkg.name}/astro`);
	});

	it("uses the same id and version as the resolved plugin and package.json", () => {
		expect(descriptor.id).toBe(plugin.id);
		expect(descriptor.version).toBe(plugin.version);
		expect(descriptor.version).toBe(pkg.version);
	});

	it("exports createPlugin as the default export", () => {
		expect(createDefault).toBe(createPlugin);
	});
});

describe("blog-blocks Portable Text blocks", () => {
	it("registers exactly linkcard, callout, youtube and button", () => {
		expect(blocks.map((b) => b.type)).toStrictEqual(["linkcard", "callout", "youtube", "button"]);
	});

	it("labels and describes every block", () => {
		for (const b of blocks) {
			expect(b.label.trim(), `[${b.type}]`).not.toBe("");
			expect(b.description.trim(), `[${b.type}]`).not.toBe("");
			expect(b.icon.trim(), `[${b.type}]`).not.toBe("");
		}
	});

	it("keeps field action ids unique inside each block", () => {
		for (const b of blocks) {
			const ids = b.fields.map((f) => f.action_id);
			expect(new Set(ids).size, `[${b.type}]`).toBe(ids.length);
		}
	});

	it("offers the callout variants the seed uses, with unique values", () => {
		expect(options("callout", "variant")).toStrictEqual(["note", "tip", "warning", "danger"]);
	});

	it("offers primary and outline button styles", () => {
		expect(options("button", "variant")).toStrictEqual(["primary", "outline"]);
	});

	it("has a Callout, YouTube and ButtonLink component for every block type", () => {
		const index = readFileSync("plugins/blog-blocks/src/astro/index.ts", "utf8");
		for (const type of blocks.map((b) => b.type)) {
			expect(index, `[${type}]`).toMatch(new RegExp(`\\b${type}\\b`, "iu"));
		}
	});
});
