import type { CollectionConfig } from "payload";

import { signedIn } from "./access";
import { previewPath, writing } from "./Posts";
import { address } from "./slug";
import { turnFields, waitForTurn } from "./Turns";

export const Pages: CollectionConfig = {
	slug: "pages",
	labels: { singular: { en: "Page", zh: "页面" }, plural: { en: "Pages", zh: "页面" } },
	access: { read: signedIn },
	admin: {
		useAsTitle: "title",
		components: { edit: { beforeDocumentControls: ["/admin/SaveState#SaveState"] } },
		livePreview: { url: ({ data, locale }) => previewPath("pages", data.slug, locale?.code) },
	},
	versions: writing,
	trash: true,
	hooks: { beforeChange: [waitForTurn] },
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
		...turnFields,
	],
};
