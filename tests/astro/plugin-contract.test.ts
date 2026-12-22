import { describe, expect, it } from "vite-plus/test";

import ButtonLink from "../../plugins/blog-blocks/src/astro/ButtonLink.astro";
import Callout from "../../plugins/blog-blocks/src/astro/Callout.astro";
import { blockComponents } from "../../plugins/blog-blocks/src/astro/index";
import { createPlugin } from "../../plugins/blog-blocks/src/index";
import { allEntries, collectionOf, portableTextOf } from "../schema/support/seed";
import { renderDom } from "./support/render";

const blocks = createPlugin().admin.portableTextBlocks ?? [];

function optionsOf(type: string, actionId: string): { label: string; value: string }[] {
	const field = blocks
		.find((b) => b.type === type)
		?.fields?.find((f) => "action_id" in f && f.action_id === actionId);
	return field && "options" in field ? field.options : [];
}

describe("editor blocks vs site renderers", () => {
	it("renders every block type the editor can insert", () => {
		expect(blocks.map((b) => b.type).toSorted()).toStrictEqual(
			Object.keys(blockComponents).toSorted(),
		);
	});

	it("maps each block type to a component, not a placeholder", () => {
		for (const component of Object.values(blockComponents)) {
			expect(component).toBeTypeOf("function");
		}
	});

	it.each(optionsOf("callout", "variant"))(
		"callout option $value renders its own variant with a label and glyph",
		async ({ value, label }) => {
			const { root } = await renderDom(Callout, {
				props: { node: { _type: "callout", variant: value, body: "x" } },
			});
			expect(root.querySelector("aside")?.className).toBe(`callout callout--${value}`);
			expect(root.querySelector(".callout-label")?.textContent).toBe(label);
			expect(root.querySelector(".callout-icon")?.textContent).not.toBe("");
		},
	);

	it.each(optionsOf("button", "variant"))(
		"button option $value renders its own variant class",
		async ({ value }) => {
			const { root } = await renderDom(ButtonLink, {
				props: { node: { _type: "button", variant: value, url: "/x", label: "L" } },
			});
			expect(root.querySelector("a")?.className).toBe(`button-link button-link--${value}`);
		},
	);
});

describe("seeded custom blocks match the editor's definition", () => {
	const customTypes = new Set(blocks.map((b) => b.type));
	const used = allEntries().flatMap(({ collection, entry }) =>
		portableTextOf(entry, collectionOf(collection)).filter((n) => customTypes.has(n._type)),
	);

	it("uses at least one plugin block", () => {
		expect(used.length).toBeGreaterThanOrEqual(3);
	});

	it("only sets properties the editor form defines", () => {
		for (const node of used) {
			const allowed = new Set([
				"_type",
				"_key",
				// Added when an entry is saved (see link/save.ts).
				...(node._type === "linkcard" ? ["link"] : []),
				...(blocks.find((b) => b.type === node._type)?.fields ?? []).map((f) =>
					"action_id" in f ? f.action_id : "",
				),
			]);
			for (const prop of Object.keys(node)) {
				expect(allowed.has(prop), `${node._type}.${prop}`).toBe(true);
			}
		}
	});

	it("only uses select values the editor offers", () => {
		for (const node of used.filter((n) => n._type === "callout")) {
			const values = optionsOf("callout", "variant").map((o) => o.value);
			expect(values, JSON.stringify(node.variant)).toContain(node.variant);
		}
	});
});
