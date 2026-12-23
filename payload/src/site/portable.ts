/**
 * The editor's document (Lexical) as Portable Text. The site already reads and sets that form:
 * notes are cut into words from it (`thought.ts`), reading time is counted on it.
 */
export interface Span {
	_type: "span";
	_key?: string;
	text: string;
	marks?: string[];
}

export interface PortableBlock {
	_type: string;
	_key: string;
	style?: string;
	listItem?: "bullet" | "number";
	level?: number;
	children?: Span[];
	markDefs?: { _key: string; _type: string; [key: string]: unknown }[];
	[key: string]: unknown;
}

interface LexicalNode {
	type: string;
	tag?: string;
	text?: string;
	format?: number | string;
	listType?: string;
	children?: LexicalNode[];
	fields?: Record<string, unknown>;
	value?: unknown;
}

/** Lexical keeps the look of a text as bits of a number. */
const FORMATS: [bit: number, mark: string][] = [
	[1, "strong"],
	[2, "em"],
	[4, "strike-through"],
	[8, "underline"],
	[16, "code"],
	[32, "sub"],
	[64, "sup"],
];

function linkTo(fields: Record<string, unknown> = {}): string {
	const doc = fields.doc as { relationTo: string; value: unknown } | undefined;
	const value = doc?.value;
	if (fields.linkType === "internal" && value && typeof value === "object" && "slug" in value) {
		return `/${doc.relationTo}/${String(value.slug)}`;
	}
	return typeof fields.url === "string" ? fields.url : "";
}

export function toPortable(state: unknown): PortableBlock[] {
	const root = (state as { root?: LexicalNode } | null | undefined)?.root;
	const out: PortableBlock[] = [];
	let count = 0;
	const key = () => `k${count++}`;

	const textBlock = (node: LexicalNode, rest: Partial<PortableBlock>) => {
		const markDefs: NonNullable<PortableBlock["markDefs"]> = [];
		const children: Span[] = [];
		const read = (nodes: LexicalNode[], marks: string[]) => {
			for (const child of nodes) {
				if (child.type === "text" || child.type === "tab") {
					const bits = typeof child.format === "number" ? child.format : 0;
					const own = FORMATS.filter(([bit]) => (bits & bit) !== 0).map(([, mark]) => mark);
					children.push({
						_type: "span",
						_key: key(),
						text: child.text ?? "",
						marks: [...marks, ...own],
					});
				} else if (child.type === "linebreak") {
					children.push({ _type: "span", _key: key(), text: "\n", marks });
				} else if (child.type === "link" || child.type === "autolink") {
					const link = { _key: key(), _type: "link", href: linkTo(child.fields) };
					markDefs.push(link);
					read(child.children ?? [], [...marks, link._key]);
				}
			}
		};
		read(
			(node.children ?? []).filter(({ type }) => type !== "list"),
			[],
		);
		// An empty line in the editor is no paragraph on the page.
		if (children.some(({ text }) => text.trim() !== "")) {
			out.push({ _type: "block", _key: key(), style: "normal", children, markDefs, ...rest });
		}
	};

	const list = (node: LexicalNode, level: number) => {
		for (const item of node.children ?? []) {
			textBlock(item, { listItem: node.listType === "number" ? "number" : "bullet", level });
			for (const inner of item.children ?? []) {
				if (inner.type === "list") {
					list(inner, level + 1);
				}
			}
		}
	};

	for (const node of root?.children ?? []) {
		switch (node.type) {
			case "heading": {
				textBlock(node, { style: node.tag });
				break;
			}
			case "quote": {
				textBlock(node, { style: "blockquote" });
				break;
			}
			case "list": {
				list(node, 1);
				break;
			}
			case "horizontalrule": {
				out.push({ _type: "break", _key: key() });
				break;
			}
			case "upload": {
				if (node.value && typeof node.value === "object") {
					const { url, alt, width, height } = node.value as Record<string, unknown>;
					out.push({ _type: "image", _key: key(), src: url, alt, width, height });
				}
				break;
			}
			case "block": {
				const { blockType, url, ...fields } = node.fields ?? {};
				// The link of the plugin calls its address `id`.
				out.push({ ...fields, _type: String(blockType), _key: key(), ...(url ? { id: url } : {}) });
				break;
			}
			default: {
				textBlock(node, {});
			}
		}
	}
	return out;
}
