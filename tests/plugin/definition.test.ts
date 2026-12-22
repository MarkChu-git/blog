import { definePlugin } from "emdash";
import { describe, expect, it } from "vite-plus/test";

import { createPlugin } from "../../plugins/blog-blocks/src/index";

type Field = NonNullable<
	NonNullable<ReturnType<typeof createPlugin>["admin"]["portableTextBlocks"]>[number]["fields"]
>[number];

const plugin = createPlugin();
const blocks = plugin.admin.portableTextBlocks ?? [];
const block = (type: string) => blocks.find((b) => b.type === type);
const fieldIds = (type: string) =>
	(block(type)?.fields ?? []).map((f) => ("action_id" in f ? f.action_id : ""));
const selectValues = (type: string, actionId: string): string[] => {
	const field = block(type)?.fields?.find((f) => "action_id" in f && f.action_id === actionId);
	return field && "options" in field ? field.options.map((o) => o.value) : [];
};

describe("createPlugin() resolved definition", () => {
	it("is a native plugin with the expected identity", () => {
		expect(plugin.id).toBe("blog-blocks");
		expect(plugin.version).toBe("0.1.0");
	});

	it("asks for what looking up a link needs, and for nothing else", () => {
		// `content:read` and `media:read` come with the right to write, and
		// `network:request` with the unrestricted one.
		expect(plugin.capabilities.toSorted()).toStrictEqual([
			"content:read",
			"content:write",
			"media:read",
			"media:write",
			"network:request",
			"network:request:unrestricted",
		]);
		expect(plugin.allowedHosts).toStrictEqual([]);
		expect(plugin.storage).toStrictEqual({});
		expect(Object.keys(plugin.hooks)).toStrictEqual(["content:beforeSave"]);
		expect(plugin.routes).toStrictEqual({});
		expect(plugin.mcp).toStrictEqual({ tools: {} });
	});

	it("only contributes Portable Text blocks to the admin", () => {
		expect(Object.keys(plugin.admin)).toStrictEqual(["portableTextBlocks"]);
	});

	it("builds an equal definition on every call without sharing state", () => {
		const other = createPlugin();
		expect(other).toStrictEqual(plugin);
		expect(other.admin.portableTextBlocks).not.toBe(plugin.admin.portableTextBlocks);
	});

	it("passes definePlugin's own validation", () => {
		expect(() => createPlugin()).not.toThrow();
	});

	it("is rejected by definePlugin if the id loses its format (guards the validator itself)", () => {
		expect(() => definePlugin({ id: "Blog Blocks", version: "0.1.0" })).toThrow(
			/Invalid plugin id/u,
		);
		expect(() => definePlugin({ id: "blog-blocks", version: "one" })).toThrow(
			/Invalid plugin version/u,
		);
	});
});

describe("editor block declarations", () => {
	it("declares each block type once", () => {
		const types = blocks.map((b) => b.type);
		expect(new Set(types).size).toBe(types.length);
	});

	it("names block types in lowercase so they match the stored _type", () => {
		for (const { type } of blocks) {
			expect(type).toMatch(/^[a-z][a-z0-9]*$/u);
		}
	});

	it("gives every block a label, description and icon for the slash menu", () => {
		for (const b of blocks) {
			expect(b.label.length, b.type).toBeGreaterThan(0);
			expect(b.description?.length ?? 0, b.type).toBeGreaterThan(0);
			expect(b.icon?.length ?? 0, b.type).toBeGreaterThan(0);
		}
	});

	it("only uses icon keys the admin knows", () => {
		const known = new Set(["video", "code", "link", "link-external"]);
		for (const b of blocks) {
			expect(known.has(b.icon ?? ""), `${b.type}: ${b.icon}`).toBe(true);
		}
	});

	it("labels each block uniquely", () => {
		const labels = blocks.map((b) => b.label);
		expect(new Set(labels).size).toBe(labels.length);
	});

	it("gives the callout the fields its component reads", () => {
		expect(fieldIds("callout")).toStrictEqual(["variant", "title", "body"]);
	});

	it("gives the youtube block the fields its component reads", () => {
		expect(fieldIds("youtube")).toStrictEqual(["id", "title"]);
	});

	it("gives the embed the fields its component reads", () => {
		expect(fieldIds("linkcard")).toStrictEqual(["id", "title", "text"]);
	});

	it("gives the button the fields its component reads", () => {
		expect(fieldIds("button")).toStrictEqual(["label", "url", "variant"]);
	});

	it("offers exactly the callout variants the component styles", () => {
		expect(selectValues("callout", "variant")).toStrictEqual(["note", "tip", "warning", "danger"]);
	});

	it("offers exactly the button variants the component styles", () => {
		expect(selectValues("button", "variant")).toStrictEqual(["primary", "outline"]);
	});

	it("lists the default variant first in each select", () => {
		expect(selectValues("callout", "variant")[0]).toBe("note");
		expect(selectValues("button", "variant")[0]).toBe("primary");
	});
});

describe("field definitions", () => {
	const allFields = blocks.flatMap((b) =>
		(b.fields ?? []).map((field) => ({ type: b.type, field })),
	);

	it("has fields to check", () => {
		expect(allFields.length).toBeGreaterThanOrEqual(8);
	});

	it("uses only text inputs and selects", () => {
		for (const { type, field } of allFields) {
			expect(["text_input", "select"], `${type}.${field.type}`).toContain(field.type);
		}
	});

	it("uses unique action ids within each block", () => {
		for (const b of blocks) {
			const ids = fieldIds(b.type);
			expect(new Set(ids).size, b.type).toBe(ids.length);
		}
	});

	it("uses snake-free lowercase action ids", () => {
		for (const { type, field } of allFields) {
			expect("action_id" in field ? field.action_id : "", type).toMatch(/^[a-z]+$/u);
		}
	});

	it("labels every field", () => {
		for (const { type, field } of allFields) {
			expect("label" in field ? field.label : "", type).not.toBe("");
		}
	});

	it("gives every select unique option values and labels", () => {
		const selects = allFields.filter(({ field }) => field.type === "select");
		expect(selects).toHaveLength(2);
		for (const { type, field } of selects) {
			const options = "options" in field ? field.options : [];
			expect(new Set(options.map((o) => o.value)).size, type).toBe(options.length);
			expect(new Set(options.map((o) => o.label)).size, type).toBe(options.length);
			expect(options.length, type).toBeGreaterThan(1);
		}
	});

	it("makes the callout body a multi-line input", () => {
		const body = block("callout")?.fields?.find(
			(f: Field) => "action_id" in f && f.action_id === "body",
		);
		expect(body && "multiline" in body ? body.multiline : false).toBe(true);
	});

	it("hints at the expected format in URL placeholders", () => {
		expect(block("youtube")?.placeholder).toMatch(/youtube/iu);
		const urlField = block("button")?.fields?.find(
			(f: Field) => "action_id" in f && f.action_id === "url",
		);
		expect(urlField && "placeholder" in urlField ? urlField.placeholder : "").toMatch(
			/^https?:\/\//u,
		);
	});
});
