import type { CollectionConfig } from "payload";

import { signedIn } from "./access";
import { previewPath, writing } from "./Posts";
import { address } from "./slug";

export const Pages: CollectionConfig = {
	slug: "pages",
	labels: { singular: { en: "Page", zh: "页面" }, plural: { en: "Pages", zh: "页面" } },
	access: { read: signedIn },
	admin: {
		useAsTitle: "title",
		livePreview: { url: ({ data, locale }) => previewPath("pages", data.slug, locale?.code) },
	},
	versions: writing,
	fields: [
		{
			name: "title",
			type: "text",
			label: { en: "Title", zh: "标题" },
			localized: true,
			required: true,
		},
		{ name: "content", type: "richText", label: { en: "Text", zh: "正文" }, localized: true },
		address,
	],
};
