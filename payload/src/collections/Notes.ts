import type { CollectionConfig } from "payload";

import { published } from "./access";
import { publishedAt, writing } from "./Posts";

export const Notes: CollectionConfig = {
	slug: "notes",
	labels: { singular: { en: "Note", zh: "随想" }, plural: { en: "Notes", zh: "随想" } },
	access: { read: published },
	admin: { useAsTitle: "name", defaultColumns: ["name", "_status", "publishedAt"] },
	defaultSort: "-publishedAt",
	versions: writing,
	fields: [
		{ name: "content", type: "richText", label: { en: "Text", zh: "正文" }, localized: true },
		{
			name: "name",
			type: "text",
			label: { en: "Name in this list", zh: "列表里的名字" },
			admin: {
				position: "sidebar",
				description: { en: "Not shown on the site.", zh: "网站上不显示。" },
			},
		},
		publishedAt,
	],
};
