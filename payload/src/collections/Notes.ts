import type { CollectionConfig, FieldHook } from "payload";

import { signedIn } from "./access";
import { publishedAt, writing } from "./Posts";
import { turnFields, waitForTurn } from "./Turns";

/** The first words of a note, as Lexical keeps them. */
function firstWords(node: unknown): string {
	const words: string[] = [];
	const collect = (part: { text?: unknown; children?: unknown }) => {
		if (typeof part.text === "string") {
			words.push(part.text);
		}
		if (Array.isArray(part.children)) {
			part.children.forEach(collect);
			words.push(" ");
		}
	};
	collect((node as { root?: object } | null)?.root ?? {});
	const text = words.join("").replaceAll(/\s+/gu, " ").trim();
	return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

/** A note has no title, and a list of dashes helps nobody. */
const nameByText: FieldHook = ({ data, originalDoc, value }) =>
	!value || value === firstWords(originalDoc?.content) ? firstWords(data?.content) || value : value;

export const Notes: CollectionConfig = {
	slug: "notes",
	labels: { singular: { en: "Note", zh: "随想" }, plural: { en: "Notes", zh: "随想" } },
	access: { read: signedIn },
	admin: {
		useAsTitle: "name",
		defaultColumns: ["name", "_status", "publishedAt"],
		components: { edit: { beforeDocumentControls: ["/admin/SaveState#SaveState"] } },
	},
	defaultSort: "-updatedAt",
	trash: true,
	versions: writing,
	hooks: { beforeChange: [waitForTurn] },
	fields: [
		{ name: "content", type: "richText", label: { en: "Text", zh: "正文" }, localized: true },
		{
			name: "name",
			type: "text",
			hooks: { beforeChange: [nameByText] },
			label: { en: "Name in this list", zh: "列表里的名字" },
			admin: {
				position: "sidebar",
				description: {
					en: "The first words, unless you write another. Not shown on the site.",
					zh: "默认用开头几个字，也可以自己填。网站上不显示。",
				},
			},
		},
		publishedAt,
		...turnFields,
	],
};
