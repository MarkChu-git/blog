import type { PortableBlock } from "../site/portable";

/** Portable Text, as in `seed/seed.json`, as the document of Payload's editor. */
const BITS: Record<string, number> = {
	strong: 1,
	em: 2,
	"strike-through": 4,
	underline: 8,
	code: 16,
};

const base = { version: 1, direction: "ltr" as const, format: "" as const, indent: 0 };

const inline = (block: PortableBlock) =>
	(block.children ?? []).map((span) => {
		const marks = span.marks ?? [];
		const text = {
			type: "text",
			version: 1,
			detail: 0,
			mode: "normal",
			style: "",
			text: span.text,
			format: marks.reduce((sum, mark) => sum | (BITS[mark] ?? 0), 0),
		};
		const link = block.markDefs?.find(
			({ _key, _type }) => _type === "link" && marks.includes(_key),
		);
		return link
			? {
					...base,
					type: "link",
					version: 3,
					fields: { linkType: "custom", url: link.href, newTab: false },
					children: [text],
				}
			: text;
	});

export function toLexical(blocks: PortableBlock[]) {
	const children: Record<string, unknown>[] = [];
	for (const block of blocks) {
		if (block._type !== "block") {
			const { _type, _key, id, ...fields } = block;
			children.push({
				type: "block",
				version: 2,
				format: "",
				fields: {
					...fields,
					id: _key,
					blockName: "",
					blockType: _type,
					...(id ? { url: id } : {}),
				},
			});
		} else if (block.listItem) {
			const last = children.at(-1);
			const items =
				last?.type === "list" && last.listType === block.listItem
					? (last.children as unknown[])
					: [];
			if (items.length === 0) {
				children.push({
					...base,
					type: "list",
					listType: block.listItem,
					tag: block.listItem === "number" ? "ol" : "ul",
					start: 1,
					children: items,
				});
			}
			items.push({ ...base, type: "listitem", value: items.length + 1, children: inline(block) });
		} else if (block.style === "blockquote") {
			children.push({ ...base, type: "quote", children: inline(block) });
		} else if (/^h\d$/u.test(block.style ?? "")) {
			children.push({ ...base, type: "heading", tag: block.style, children: inline(block) });
		} else {
			children.push({
				...base,
				type: "paragraph",
				textFormat: 0,
				textStyle: "",
				children: inline(block),
			});
		}
	}
	return { root: { ...base, type: "root", children } };
}
